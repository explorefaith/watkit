"use client";

// The guided registration flow — eight focused stages behind one
// persistent state object, so stepping backward and forward never
// loses what the user typed.
//
// This file is the brain; the looks live elsewhere:
//   - src/components/auth/signup/signup-shell.tsx — the two-column
//     frame, direction-aware step transitions, progress, mobile banner
//   - src/components/auth/signup/stage-forms.tsx — the eight left-side
//     stage layouts
//   - src/components/auth/signup/side-panels.tsx — the eight right-side
//     demo panels
//   - src/components/auth/signup/signup-data.ts — shared wizard state
//     shape + validation helpers
//
// Backend reality map (kept honest, nothing is faked):
//   - Stage 5 → 6: `signUp` creates the Supabase user (unconfirmed)
//     and triggers the confirmation email. `verifyOTP({ type:
//     "signup" })` consumes the emailed code and opens the session.
//     If a project's email template only carries the magic link,
//     the note under the boxes says so plainly.
//   - Stage 8: what the schema supports (full_name, avatar_url) is
//     written to `profiles`; everything else (username, DOB, gender,
//     WhatsApp number, country, language, preference) is persisted
//     to `auth.users.user_metadata` via `updateUser` — a real
//     backend write with no migration. Username *uniqueness* has no
//     backend check yet; the field says so instead of pretending.
//   - Google sign-in: omitted — the current auth system exposes
//     email/password only; an OAuth button would error on projects
//     without the provider configured.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { applyOtpInput, DEFAULT_OTP_LENGTH, isOtpComplete } from "@/lib/auth/otp-input";
import { Button } from "@/components/ui/button";
import { passwordStrength } from "@/components/auth/password-input";
import {
  EMAIL_RE,
  INITIAL,
  USERNAME_RE,
  ageFromDob,
  type WizardData,
} from "@/components/auth/signup/signup-data";
import { SignupShell } from "@/components/auth/signup/signup-shell";
import {
  Banner,
  StageForm,
  itemVariants,
} from "@/components/auth/signup/stage-forms";

const TOTAL_STAGES = 8;

/** How long the success wave plays before the wizard advances. */
const OTP_WAVE_MS = 700;

export function SignupWizard({
  inviteToken,
}: {
  /** Carried from `/join/<token>` — the confirmation email redirects
   * the verified user to the invite accept screen, not the dashboard. */
  inviteToken: string | null;
}) {
  const t = useTranslations("SignupWizard");

  const [stage, setStage] = useState(0); // 0-based; 0..7
  const [data, setData] = useState<WizardData>(INITIAL);
  const [error, setError] = useState<string | null>(null);

  // Transition direction: +1 continue, −1 back. Both halves of the
  // shell enter from this side.
  const [direction, setDirection] = useState(1);
  // True for one beat after a blocked continue — the form shakes.
  const [shaking, setShaking] = useState(false);

  // Stage 6 (OTP) state. Supabase's email OTP length is a server-side
  // policy (6 digits historically, 8 digits on newer projects) and is
  // not exposed in the dashboard — so the boxes adapt to whatever the
  // emailed code looks like (paste-driven, capped at 8).
  const [otp, setOtp] = useState<string[]>(Array(DEFAULT_OTP_LENGTH).fill(""));
  const otpCount = otp.length;
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  // The instant verifyOtp succeeds: drives the green wave across the
  // boxes before the wizard advances.
  const [otpVerified, setOtpVerified] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [resent, setResent] = useState(false);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpFocusRef = useRef<number | null>(null);
  const signUpFiredRef = useRef(false);

  // Final-stage state
  const [finishing, setFinishing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const titleRef = useRef<HTMLHeadingElement | null>(null);

  const set = useCallback(
    <K extends keyof WizardData>(key: K, value: WizardData[K]) => {
      setData((prev) => ({ ...prev, [key]: value }));
      setError(null);
    },
    [],
  );

  // ---- per-stage validation (gates Continue) ----
  const stageError = useMemo((): string | null => {
    switch (stage) {
      case 0:
        if (!data.firstName.trim() || !data.lastName.trim()) return t("errRequired");
        return null;
      case 1:
        if (!USERNAME_RE.test(data.username)) return t("errUsername");
        return null;
      case 2: {
        const age = ageFromDob(data.dob);
        if (age === null || age < 13) return t("errDob");
        return null;
      }
      case 3:
        if (!EMAIL_RE.test(data.email)) return t("errEmail");
        return null;
      case 4:
        if (data.password.length < 6) return t("errPwShort");
        if (data.password !== data.confirmPassword) return t("errPwMatch");
        return null;
      case 5:
        if (!isOtpComplete(otp)) return t("errRequired");
        return null;
      case 6: {
        const digits = data.whatsapp.replace(/\D/g, "");
        if (digits.length > 0 && (digits.length < 6 || digits.length > 15))
          return t("errPhone");
        return null;
      }
      default:
        return null;
    }
  }, [stage, data, otp, otpCount, t]);

  // Clear entered OTP digits whenever the stage mounts fresh.
  useEffect(() => {
    if (stage === 5) setOtp((prev) => Array(prev.length).fill(""));
  }, [stage]);

  const fullName = `${data.firstName} ${data.lastName}`.trim();

  // ---- Stage 6 entry: create the Supabase user (unconfirmed) ----
  useEffect(() => {
    if (stage !== 5 || signUpFiredRef.current) return;
    signUpFiredRef.current = true;
    setOtpBusy(true);
    const next = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    const supabase = createClient();
    supabase.auth
      .signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: fullName,
            username: data.username,
          },
          // The emailed LINK (fallback path) must return to the
          // callback, which exchanges it for a session and forwards
          // to `next` — same contract as the old single-page signup.
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      })
      .then(({ error }) => {
        if (error) {
          if (error.message.toLowerCase().includes("already registered")) {
            setError(t("emailTaken"));
          } else {
            setError(error.message);
          }
        }
        setOtpBusy(false);
        setOtpCountdown(60);
      });
    // `data` is intentionally read once per entry; edits happen on
    // earlier stages where signUpFiredRef resets via email change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Countdown timer for the resend control.
  useEffect(() => {
    if (otpCountdown <= 0) return;
    const id = setTimeout(() => setOtpCountdown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [otpCountdown]);

  const resendCode = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: data.email,
    });
    if (!error) {
      setResent(true);
      setOtpCountdown(60);
    } else {
      setError(error.message);
    }
  };

  const verifyOtp = async (): Promise<boolean> => {
    setOtpBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: data.email,
      token: otp.join(""),
      type: "signup",
    });
    setOtpBusy(false);
    if (error) {
      setError(t("otpErr"));
      return false;
    }
    setAccountCreated(true);
    return true;
  };

  // ---- navigation ----
  const triggerShake = useCallback(() => {
    setShaking(true);
    window.setTimeout(() => setShaking(false), 520);
  }, []);

  const goNext = async () => {
    if (stageError) {
      // The button stays clickable so invalid submits answer with a
      // shake instead of a dead click.
      triggerShake();
      return;
    }
    if (stage === 5) {
      if (otpVerified) return; // wave already playing
      const ok = await verifyOtp();
      if (!ok) {
        triggerShake();
        return;
      }
      // The success wave sweeps the boxes; an effect below advances
      // once it has played — state-driven, so the timer always closes
      // over fresh state even after back-navigation re-entries.
      setOtpVerified(true);
      return;
    }
    setError(null);
    setDirection(1);
    setStage((s) => Math.min(s + 1, TOTAL_STAGES - 1));
  };

  const goBack = () => {
    // A pending wave must not fire after the user stepped back —
    // dropping otpVerified also cancels the advance effect below.
    setOtpVerified(false);
    setError(null);
    setDirection(-1);
    // Leaving the OTP stage resets the one-shot signup trigger so a
    // user who edits their email gets a fresh confirmation mail.
    if (stage === 5) signUpFiredRef.current = false;
    setStage((s) => Math.max(s - 1, 0));
  };

  // After the verify wave has played, step forward. Lives in an effect
  // so the timeout always closes over current state, and stepping back
  // mid-wave cancels it via the cleanup.
  useEffect(() => {
    if (!otpVerified) return;
    const id = window.setTimeout(() => {
      setError(null);
      setDirection(1);
      setStage((s) => (s === 5 ? Math.min(s + 1, TOTAL_STAGES - 1) : s));
    }, OTP_WAVE_MS);
    return () => window.clearTimeout(id);
  }, [otpVerified]);

  // Focus the stage heading after each transition — the screen reader
  // announces the new step without stealing focus on mobile inputs.
  useEffect(() => {
    const id = window.setTimeout(
      () => titleRef.current?.focus({ preventScroll: true }),
      300,
    );
    return () => window.clearTimeout(id);
  }, [stage]);

  // OTP input handlers: auto-advance, backspace to previous, paste
  // replaces full codes, arrows navigate.
  const onOtpChange = (i: number, raw: string) => {
    const next = applyOtpInput(otp, i, raw);
    otpFocusRef.current = next.focusIndex;
    setOtp(next.otp);
    setError(null);
  };

  // A paste can mount more slots; focus only after those refs exist.
  useEffect(() => {
    const target = otpFocusRef.current;
    otpFocusRef.current = null;
    if (stage === 5 && target !== null) otpRefs.current[target]?.focus();
  }, [otp, stage]);

  const onOtpKeyDown = (
    i: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      otpRefs.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) {
      otpRefs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < otpCount - 1) {
      otpRefs.current[i + 1]?.focus();
    }
  };

  // ---- final submit: persist what the backend supports ----
  const finish = async () => {
    setFinishing(true);
    setSaveError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("no session");

      // Avatar — same bucket + path contract as Settings → Profile.
      let avatarUrl: string | undefined;
      if (data.avatar) {
        const ext = data.avatar.name.split(".").pop()?.toLowerCase() || "png";
        const path = `${user.id}/avatar-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("avatars")
          .upload(path, data.avatar, {
            cacheControl: "3600",
            upsert: true,
            contentType: data.avatar.type,
          });
        if (!upErr) {
          const { data: pub } = supabase.storage
            .from("avatars")
            .getPublicUrl(path);
          avatarUrl = pub.publicUrl;
        }
      }

      // Schema-backed columns → profiles.
      const { error: profileErr } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
        })
        .eq("user_id", user.id);

      // Everything else → user metadata (real write, no migration).
      const { error: metaErr } = await supabase.auth.updateUser({
        data: {
          username: data.username || null,
          date_of_birth: data.dob || null,
          gender: data.gender || null,
          whatsapp_number: data.whatsapp
            ? `${data.whatsappDial}${data.whatsapp.replace(/\D/g, "")}`
            : null,
          country: data.country || null,
          preferred_language: data.language || null,
          product_email_updates: data.emailUpdates,
        },
      });

      if (profileErr || metaErr) {
        const message = profileErr?.message ?? metaErr?.message ?? "";
        setSaveError(t("saveErr", { message }));
        setFinishing(false);
        return;
      }

      // Full-page navigation so the middleware sees the fresh session
      // cookies (issue #365 — same contract as /login).
      const destination = inviteToken
        ? `/join/${encodeURIComponent(inviteToken)}`
        : "/dashboard";
      window.location.href = destination;
    } catch (e) {
      setSaveError(t("saveErr", { message: String(e) }));
      setFinishing(false);
    }
  };

  // ---- presentation ----

  const primaryBtnCls =
    "h-12 w-full rounded-full bg-primary font-semibold text-primary-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover active:translate-y-0 active:scale-[0.98] disabled:opacity-60";

  const glowStyle = {
    boxShadow:
      "0 14px 30px -10px color-mix(in srgb, var(--primary) 55%, transparent)",
  } as const;

  const signInLink = (
    <p className="text-center text-sm text-muted-foreground">
      {t("haveAccount")}{" "}
      <Link
        href={inviteToken ? `/login?invite=${encodeURIComponent(inviteToken)}` : "/login"}
        className="font-medium text-primary hover:text-primary/80"
      >
        {t("signIn")}
      </Link>
    </p>
  );

  const nav =
    stage === 7 ? (
      <div className="mt-6 flex flex-col gap-3">
        <Button
          type="button"
          onClick={finish}
          disabled={finishing}
          className={primaryBtnCls}
          style={glowStyle}
        >
          {finishing ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("creating")}
            </>
          ) : (
            <>
              {t("goDashboard")}
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
        {signInLink}
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        <Button
          type="button"
          onClick={goNext}
          disabled={otpBusy || (stage === 5 && otpVerified)}
          aria-disabled={stageError ? true : undefined}
          className={primaryBtnCls}
          style={glowStyle}
        >
          {otpBusy && stage === 5 ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("otpCreating")}
            </>
          ) : (
            <>
              {stage === 5 ? t("otpVerify") : t("continue")}
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
        {signInLink}
        {/* Announces blocked continues to assistive tech — the shake
            alone is silent for screen readers. */}
        <span aria-live="assertive" className="sr-only">
          {shaking && stageError ? stageError : ""}
        </span>
      </div>
    );

  const stageChildren = (
    <>
      <motion.h1
        variants={itemVariants(0)}
        tabIndex={-1}
        ref={titleRef}
        className="font-heading text-3xl font-bold tracking-tight text-foreground focus:outline-none sm:text-4xl"
      >
        {t(`st${stage + 1}Title`)}
      </motion.h1>
      <motion.p
        variants={itemVariants(1)}
        className="text-sm leading-relaxed text-muted-foreground"
      >
        {stage === 5
          ? t("st6Desc", { email: data.email })
          : t(`st${stage + 1}Desc`)}
      </motion.p>

      <AnimatePresence initial={false}>
        {error && (
          <Banner key="error" tone="error">
            {error}
          </Banner>
        )}
        {accountCreated && stage >= 6 && (
          <Banner key="acct" tone="good">
            {t("acctCreated")}
          </Banner>
        )}
      </AnimatePresence>

      <div className="mt-1">
        <StageForm
          stage={stage}
          data={data}
          set={set}
          stageError={stageError}
          saveError={saveError}
          fullName={fullName}
          otp={otp}
          otpCount={otpCount}
          otpCountdown={otpCountdown}
          otpVerified={otpVerified}
          resent={resent}
          onOtpChange={onOtpChange}
          onOtpKeyDown={onOtpKeyDown}
          otpRefs={otpRefs}
          onResend={resendCode}
        />
      </div>
    </>
  );

  return (
    <SignupShell
      stage={stage}
      direction={direction}
      shaking={shaking}
      onBack={goBack}
      nav={nav}
      side={{
        data,
        strength: passwordStrength(data.password),
        otpVerified,
        otpCount,
      }}
    >
      {stageChildren}
    </SignupShell>
  );
}
