"use client";

// The guided registration flow — eight focused stages behind one
// persistent state object, so stepping backward and forward never
// loses what the user typed.
//
// Backend reality map (kept honest, nothing is faked):
//   - Stage 5 → 6: `signUp` creates the Supabase user (unconfirmed)
//     and triggers the confirmation email. `verifyOTP({ type:
//     "signup" })` consumes the 6-digit code and opens the session.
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
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  Mail,
  User,
  AtSign,
  CalendarDays,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";

const TOTAL_STAGES = 8;

interface WizardData {
  firstName: string;
  lastName: string;
  username: string;
  dob: string;
  gender: string;
  email: string;
  password: string;
  confirmPassword: string;
  whatsappDial: string;
  whatsapp: string;
  avatar: File | null;
  avatarPreview: string | null;
  country: string;
  language: string;
  emailUpdates: boolean;
}

const INITIAL: WizardData = {
  firstName: "",
  lastName: "",
  username: "",
  dob: "",
  gender: "pnts",
  email: "",
  password: "",
  confirmPassword: "",
  whatsappDial: "+880",
  whatsapp: "",
  avatar: null,
  avatarPreview: null,
  country: "",
  language: "",
  emailUpdates: false,
};

// Compact dial-code list — Bangladesh first (the app's birthplace),
// then the markets a self-hosted WhatsApp CRM is most likely to run in.
const COUNTRIES: Array<{ dial: string; name: string }> = [
  { dial: "+880", name: "Bangladesh 🇧🇩" },
  { dial: "+91", name: "India 🇮🇳" },
  { dial: "+92", name: "Pakistan 🇵🇰" },
  { dial: "+971", name: "UAE 🇦🇪" },
  { dial: "+966", name: "Saudi Arabia 🇸🇦" },
  { dial: "+60", name: "Malaysia 🇲🇾" },
  { dial: "+65", name: "Singapore 🇸🇬" },
  { dial: "+62", name: "Indonesia 🇮🇩" },
  { dial: "+44", name: "United Kingdom 🇬🇧" },
  { dial: "+1", name: "United States / Canada 🇺🇸" },
  { dial: "+49", name: "Germany 🇩🇪" },
  { dial: "+33", name: "France 🇫🇷" },
  { dial: "+34", name: "Spain 🇪🇸" },
  { dial: "+351", name: "Portugal 🇵🇹" },
  { dial: "+39", name: "Italy 🇮🇹" },
  { dial: "+31", name: "Netherlands 🇳🇱" },
  { dial: "+46", name: "Sweden 🇸🇪" },
  { dial: "+55", name: "Brazil 🇧🇷" },
  { dial: "+82", name: "South Korea 🇰🇷" },
  { dial: "+81", name: "Japan 🇯🇵" },
  { dial: "+61", name: "Australia 🇦🇺" },
  { dial: "+90", name: "Türkiye 🇹🇷" },
  { dial: "+20", name: "Egypt 🇪🇬" },
  { dial: "+234", name: "Nigeria 🇳🇬" },
];

const LANGUAGES: Array<{ value: string; label: string }> = [
  { value: "en", label: "English" },
  { value: "ko", label: "한국어" },
  { value: "pt", label: "Português (BR)" },
  { value: "es", label: "Español" },
];

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function ageFromDob(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}

function FieldError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

function Banner({
  tone,
  children,
}: {
  tone: "error" | "good" | "warn";
  children: React.ReactNode;
}) {
  const cls =
    tone === "error"
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : tone === "good"
        ? "border-primary/30 bg-primary-soft text-primary"
        : "border-status-warning/30 bg-status-warning/10 text-status-warning";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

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

  // Stage 6 (OTP) state. Supabase's email OTP length is a server-side
  // policy (6 digits historically, 8 digits on newer projects) and is
  // not exposed in the dashboard — so the boxes adapt to whatever the
  // emailed code looks like (paste-driven, capped at 8).
  const [otp, setOtp] = useState<string[]>(Array(8).fill(""));
  const [otpCount, setOtpCount] = useState(8);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [accountCreated, setAccountCreated] = useState(false);
  const [resent, setResent] = useState(false);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const signUpFiredRef = useRef(false);

  // Final-stage state
  const [finishing, setFinishing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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
        if (otp.join("").length < otpCount) return t("errRequired");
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
    if (stage === 5) setOtp(Array(otpCount).fill(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when entering the stage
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
  const goNext = async () => {
    if (stageError) return;
    if (stage === 5) {
      const ok = await verifyOtp();
      if (!ok) return;
    }
    setError(null);
    setStage((s) => Math.min(s + 1, TOTAL_STAGES - 1));
  };

  const goBack = () => {
    setError(null);
    // Leaving the OTP stage resets the one-shot signup trigger so a
    // user who edits their email gets a fresh confirmation mail.
    if (stage === 5) signUpFiredRef.current = false;
    setStage((s) => Math.max(s - 1, 0));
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

  // OTP input handlers: auto-advance, backspace to previous, paste
  // distributes across all six boxes, arrows navigate.
  const onOtpChange = (i: number, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setOtp((prev) => prev.map((v, idx) => (idx === i ? "" : v)));
      return;
    }
    // A full code pasted at once sets the box count to its length —
    // Supabase projects differ (6 digits historically, 8 now), so the
    // boxes grow or shrink to match whatever arrived, within 6–8.
    if (digits.length >= 6) {
      setOtpCount(Math.max(6, Math.min(8, digits.length)));
    }
    if (i + digits.length > otpCount && otpCount < 8) {
      setOtpCount(Math.min(8, i + digits.length));
    }
    setOtp((prev) => {
      const next = [...prev, ...Array(Math.max(0, i + digits.length - prev.length)).fill("")];
      for (let d = 0; d < digits.length && i + d < next.length; d += 1) {
        next[i + d] = digits[d];
      }
      return next;
    });
    const target = Math.min(i + digits.length - 1, 7);
    otpRefs.current[target]?.focus();
  };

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

  const stageHead = (
    <>
      {/* Progress — persistent position + remaining count */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {t("stepOf", { current: stage + 1, total: TOTAL_STAGES })}
          </span>
          {stage > 0 && (
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              {t("back")}
            </button>
          )}
        </div>
        <div
          className="mt-2.5 flex gap-1.5"
          role="progressbar"
          aria-valuenow={stage + 1}
          aria-valuemin={1}
          aria-valuemax={TOTAL_STAGES}
        >
          {Array.from({ length: TOTAL_STAGES }).map((_, i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= stage ? "bg-primary" : "bg-border"
              }`}
            />
          ))}
        </div>
      </div>

      <h1
        tabIndex={-1}
        className="mt-6 font-heading text-3xl font-bold tracking-tight text-foreground focus:outline-none sm:text-4xl"
      >
        {t(`st${stage + 1}Title`)}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {stage === 5
          ? t("st6Desc", { email: data.email })
          : t(`st${stage + 1}Desc`)}
      </p>
    </>
  );

  const navButtons = (
    <div className="mt-8 flex flex-col gap-3">
      <Button
        type="button"
        onClick={goNext}
        disabled={!!stageError || otpBusy}
        className="h-12 w-full rounded-full bg-primary font-semibold text-primary-foreground transition-transform hover:bg-primary-hover hover:scale-[1.02] active:scale-[0.99] disabled:opacity-50"
        style={{
          boxShadow:
            "0 14px 30px -10px color-mix(in srgb, var(--primary) 55%, transparent)",
        }}
      >
        {otpBusy && stage === 5 ? (
          t("otpCreating")
        ) : (
          <>
            {stage === 5 ? t("otpVerify") : t("continue")}
            <ArrowRight className="size-4" />
          </>
        )}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link
          href={inviteToken ? `/login?invite=${encodeURIComponent(inviteToken)}` : "/login"}
          className="font-medium text-primary hover:text-primary/80"
        >
          {t("signIn")}
        </Link>
      </p>
    </div>
  );

  return (
    <AuthShell>
      {stageHead}
      <div className="mt-7 flex flex-col gap-5">
        {error && <Banner tone="error">{error}</Banner>}
        {resent && <Banner tone="good">{t("otpResent")}</Banner>}
        {accountCreated && stage >= 6 && (
          <Banner tone="good">{t("acctCreated")}</Banner>
        )}

        {/* Stage 1 — names */}
        {stage === 0 && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="firstName" className="text-muted-foreground">
                {t("firstName")} *
              </Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="firstName"
                  value={data.firstName}
                  onChange={(e) => set("firstName", e.target.value)}
                  required
                  autoComplete="given-name"
                  className="h-11 rounded-xl border-input bg-card pl-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="lastName" className="text-muted-foreground">
                {t("lastName")} *
              </Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground opacity-0" />
                <Input
                  id="lastName"
                  value={data.lastName}
                  onChange={(e) => set("lastName", e.target.value)}
                  required
                  autoComplete="family-name"
                  className="h-11 rounded-xl border-input bg-card px-3.5 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                />
              </div>
            </div>
          </>
        )}

        {/* Stage 2 — username */}
        {stage === 1 && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="username" className="text-muted-foreground">
                {t("username")} *
              </Label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="username"
                  value={data.username}
                  onChange={(e) =>
                    set("username", e.target.value.toLowerCase().replace(/\s/g, ""))
                  }
                  required
                  autoComplete="username"
                  className="h-11 rounded-xl border-input bg-card pl-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                />
                {USERNAME_RE.test(data.username) && (
                  <CircleCheck className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-primary" />
                )}
              </div>
              <FieldError message={stageError} />
              {USERNAME_RE.test(data.username) && (
                <p className="text-xs font-medium text-primary">{t("usernameOk")}</p>
              )}
              <p className="text-xs leading-relaxed text-muted-foreground/80">
                {t("usernameNote")}
              </p>
            </div>
          </>
        )}

        {/* Stage 3 — DOB + gender */}
        {stage === 2 && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="dob" className="text-muted-foreground">
                {t("dob")} *
              </Label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="dob"
                  type="date"
                  value={data.dob}
                  onChange={(e) => set("dob", e.target.value)}
                  required
                  autoComplete="bday"
                  max={new Date().toISOString().slice(0, 10)}
                  className="h-11 rounded-xl border-input bg-card pl-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                />
              </div>
              <FieldError message={stageError} />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">{t("gender")}</Label>
              <Select value={data.gender} onValueChange={(v) => set("gender", v ?? "pnts")}>
                <SelectTrigger className="h-11 rounded-xl border-input bg-card text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">{t("genderFemale")}</SelectItem>
                  <SelectItem value="male">{t("genderMale")}</SelectItem>
                  <SelectItem value="nonbinary">{t("genderNonBinary")}</SelectItem>
                  <SelectItem value="pnts">{t("genderPNTS")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        )}

        {/* Stage 4 — email */}
        {stage === 3 && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="email" className="text-muted-foreground">
              Email *
            </Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                value={data.email}
                onChange={(e) => set("email", e.target.value)}
                required
                autoComplete="email"
                className="h-11 rounded-xl border-input bg-card pl-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
              />
            </div>
            <FieldError message={stageError} />
          </div>
        )}

        {/* Stage 5 — password */}
        {stage === 4 && (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password" className="text-muted-foreground">
                Password *
              </Label>
              <PasswordInput
                id="password"
                value={data.password}
                onChange={(e) => set("password", e.target.value)}
                required
                autoComplete="new-password"
              />
              <PasswordStrengthMeter password={data.password} />
              <FieldError
                message={data.password.length > 0 && data.password.length < 6 ? t("errPwShort") : null}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirmPassword" className="text-muted-foreground">
                Confirm password *
              </Label>
              <div className="relative">
                <PasswordInput
                  id="confirmPassword"
                  value={data.confirmPassword}
                  onChange={(e) => set("confirmPassword", e.target.value)}
                  required
                  autoComplete="new-password"
                />
                {data.confirmPassword.length > 0 &&
                  data.confirmPassword === data.password && (
                    <CircleCheck className="pointer-events-none absolute right-12 top-1/2 size-4 -translate-y-1/2 text-primary" />
                  )}
              </div>
              <FieldError
                message={
                  data.confirmPassword.length > 0 &&
                  data.confirmPassword !== data.password
                    ? t("errPwMatch")
                    : null
                }
              />
            </div>
          </>
        )}

        {/* Stage 6 — OTP */}
        {stage === 5 && (
          <>
            <p className="text-sm text-muted-foreground">
              {t("otpLabel")} —{" "}
              <span className="font-medium text-foreground">{data.email}</span>
            </p>
            <div className="flex gap-2" role="group" aria-label={t("otpLabel")}>
              {Array.from({ length: Math.max(otpCount, otp.length) }).map((_, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpRefs.current[i] = el;
                  }}
                  value={otp[i] ?? ""}
                  onChange={(e) => onOtpChange(i, e.target.value)}
                  onKeyDown={(e) => onOtpKeyDown(i, e)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-label={`${t("otpLabel")} ${i + 1}`}
                  maxLength={8}
                  className="h-13 w-full min-w-0 rounded-xl border border-input bg-card text-center text-lg font-semibold text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                />
              ))}
            </div>
            <FieldError message={stageError} />
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {otpCountdown > 0
                  ? t("otpResendIn", { seconds: otpCountdown })
                  : null}
              </span>
              <button
                type="button"
                onClick={resendCode}
                disabled={otpCountdown > 0}
                className="font-medium text-primary transition-colors hover:text-primary/80 disabled:opacity-40"
              >
                {t("otpResend")}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground/80">
              {t("otpLinkNote")}
            </p>
          </>
        )}

        {/* Stage 7 — WhatsApp number (optional, validated when present) */}
        {stage === 6 && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="whatsapp" className="text-muted-foreground">
              {t("whatsapp")}
            </Label>
            <div className="flex gap-2">
              <Select
                value={data.whatsappDial}
                onValueChange={(v) => set("whatsappDial", v ?? "+880")}
              >
                <SelectTrigger className="h-11 w-[130px] shrink-0 rounded-xl border-input bg-card text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRIES.map((c) => (
                    <SelectItem key={c.dial} value={c.dial}>
                      {c.dial} {c.name.split(" ")[0]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="relative min-w-0 flex-1">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="whatsapp"
                  inputMode="tel"
                  value={data.whatsapp}
                  onChange={(e) => set("whatsapp", e.target.value.replace(/[^\d\s-]/g, ""))}
                  autoComplete="tel-national"
                  className="h-11 rounded-xl border-input bg-card pl-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
                />
              </div>
            </div>
            <FieldError message={stageError} />
          </div>
        )}

        {/* Stage 8 — optional details + review */}
        {stage === 7 && (
          <>
            <div className="flex flex-col gap-4">
              {/* Avatar */}
              <div className="flex items-center gap-4">
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-lg font-semibold text-muted-foreground">
                  {data.avatarPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
                    <img
                      src={data.avatarPreview}
                      alt=""
                      className="size-14 object-cover"
                    />
                  ) : (
                    (data.firstName[0] ?? "?").toUpperCase()
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <Label htmlFor="avatar" className="text-muted-foreground">
                    {t("profilePicture")}
                  </Label>
                  <input
                    id="avatar"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      set("avatar", file);
                      set(
                        "avatarPreview",
                        file ? URL.createObjectURL(file) : null,
                      );
                    }}
                    className="mt-1.5 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-muted file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-foreground hover:file:bg-accent"
                  />
                </div>
              </div>

              {/* Country + language */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">{t("country")}</Label>
                  <Select
                    value={data.country || undefined}
                    onValueChange={(v) => set("country", v ?? "")}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-input bg-card text-foreground">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.name} value={c.name}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">{t("language")}</Label>
                  <Select
                    value={data.language || undefined}
                    onValueChange={(v) => set("language", v ?? "")}
                  >
                    <SelectTrigger className="h-11 rounded-xl border-input bg-card text-foreground">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      {LANGUAGES.map((l) => (
                        <SelectItem key={l.value} value={l.value}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Preference toggle */}
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={data.emailUpdates}
                  onChange={(e) => set("emailUpdates", e.target.checked)}
                  className="size-4 rounded border-input accent-[var(--primary)]"
                />
                {t("prefUpdates")}
              </label>
            </div>

            {/* Review summary */}
            <div className="mt-2 rounded-xl border border-border bg-card p-4">
              <h2 className="font-heading text-sm font-semibold text-foreground">
                {t("reviewTitle")}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">{t("reviewDesc")}</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                {[
                  [t("reviewName"), fullName],
                  [t("reviewUsername"), data.username],
                  [t("reviewEmail"), data.email],
                  [
                    t("reviewWhatsapp"),
                    data.whatsapp
                      ? `${data.whatsappDial} ${data.whatsapp}`
                      : "—",
                  ],
                  [
                    t("reviewCountry"),
                    data.country || "—",
                  ],
                  [
                    t("reviewLanguage"),
                    LANGUAGES.find((l) => l.value === data.language)?.label ?? "—",
                  ],
                  [
                    t("reviewGender"),
                    data.gender === "pnts"
                      ? t("genderPNTS")
                      : data.gender === "female"
                        ? t("genderFemale")
                        : data.gender === "male"
                          ? t("genderMale")
                          : t("genderNonBinary"),
                  ],
                  [t("reviewDob"), data.dob || "—"],
                  [t("reviewPw"), "••••••••"],
                ].map(([label, value]) => (
                  <div key={label} className="col-span-2 grid grid-cols-subgrid">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="truncate text-right font-medium text-foreground">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            {saveError && <Banner tone="error">{saveError}</Banner>}
          </>
        )}
      </div>

      {/* Navigation */}
      {stage === 7 ? (
        <div className="mt-8 flex flex-col gap-3">
          <Button
            type="button"
            onClick={finish}
            disabled={finishing}
            className="h-12 w-full rounded-full bg-primary font-semibold text-primary-foreground transition-transform hover:bg-primary-hover hover:scale-[1.02] active:scale-[0.99] disabled:opacity-50"
            style={{
              boxShadow:
                "0 14px 30px -10px color-mix(in srgb, var(--primary) 55%, transparent)",
            }}
          >
            {finishing ? t("creating") : (
              <>
                {t("goDashboard")}
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t("haveAccount")}{" "}
            <Link
              href={inviteToken ? `/login?invite=${encodeURIComponent(inviteToken)}` : "/login"}
              className="font-medium text-primary hover:text-primary/80"
            >
              {t("signIn")}
            </Link>
          </p>
        </div>
      ) : (
        navButtons
      )}
    </AuthShell>
  );
}
