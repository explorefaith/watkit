"use client";

// The eight left-side stage layouts — each one shaped around what the
// stage actually asks for, not a repeated "label + input + button"
// pattern. Pure presentation: every component receives its values and
// callbacks as props; all state and backend logic lives in the wizard.
//
// Layout map:
//   1 Name      — two columns + live serif signature preview
//   2 Username  — handle input + auto-suggested pill chips
//   3 About     — date field + segmented gender chips (no dropdown)
//   4 Email     — one oversized field, full attention
//   5 Password  — the classic pair, tightened
//   6 OTP       — adaptive boxes with pop + success wave
//   7 WhatsApp  — a "connect your channel" card
//   8 Finish    — profile touches + review checklist

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, type HTMLMotionProps } from "framer-motion";
import {
  AtSign,
  CalendarDays,
  CircleCheck,
  Mail,
  Phone,
  User,
} from "lucide-react";
import { DUR, EASE } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import {
  COUNTRIES,
  EMAIL_RE,
  LANGUAGES,
  USERNAME_RE,
  type WizardData,
} from "@/components/auth/signup/signup-data";

// ---------------------------------------------------------------------------
// Shared motion primitives — the stagger items inside a stage.
// Delays are explicit per item (heading 0, subtext 1, fields 2…) —
// deterministic through any DOM nesting, unlike context-based stagger.
// ---------------------------------------------------------------------------

export function itemVariants(i = 0) {
  return {
    enter: { opacity: 0, y: 16 },
    center: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.45,
        ease: EASE,
        delay: DUR.staggerDelay + i * DUR.stagger,
      },
    },
  };
}

export function MotionItem({
  i = 0,
  className,
  children,
  ...rest
}: HTMLMotionProps<"div"> & { i?: number }) {
  return (
    <motion.div variants={itemVariants(i)} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

// Error/success messages slide down and fade; nothing pops in cold.
export function FieldError({ message }: { message: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: -4 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="overflow-hidden text-xs font-medium text-destructive"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

export function Banner({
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
    <motion.div
      role={tone === "error" ? "alert" : "status"}
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.3, ease: EASE }}
      className={`overflow-hidden rounded-lg border px-4 py-3 text-sm ${cls}`}
    >
      {children}
    </motion.div>
  );
}

// The whole form block shakes only when a continue is blocked —
// never on mount, never on exit. Pure CSS (see .animate-shake in
// globals.css) so it never fights the framer variants around it.
export function ShakeBox({
  shaking,
  children,
}: {
  shaking: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-5", shaking && "animate-shake")}>
      {children}
    </div>
  );
}

// Shared input look — taller than the default, warm focus ring, and
// the label lifts + takes the accent while the field is focused.
const inputCls =
  "h-12 rounded-xl border-input bg-card text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20";

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <Label
      htmlFor={htmlFor}
      className="transition-all duration-200 group-focus-within:-translate-y-px group-focus-within:text-primary"
    >
      {children}
    </Label>
  );
}

// ---------------------------------------------------------------------------
// Stage 1 — Name
// ---------------------------------------------------------------------------

function NameStage({
  data,
  set,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const t = useTranslations("SignupWizard");
  const fullName = `${data.firstName} ${data.lastName}`.trim();

  return (
    <>
      <MotionItem i={2} className="group grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="firstName">{t("firstName")} *</FieldLabel>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="firstName"
              value={data.firstName}
              onChange={(e) => set("firstName", e.target.value)}
              required
              autoComplete="given-name"
              className={cn(inputCls, "pl-10")}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="lastName">{t("lastName")} *</FieldLabel>
          <div className="relative">
            <Input
              id="lastName"
              value={data.lastName}
              onChange={(e) => set("lastName", e.target.value)}
              required
              autoComplete="family-name"
              className={inputCls}
            />
          </div>
        </div>
      </MotionItem>

      {/* The name takes human form — serif signature updates live. */}
      <MotionItem
        i={3}
        className="rounded-2xl border border-primary/15 bg-primary-soft/40 px-5 py-4"
      >
        <p className="text-xs font-medium text-muted-foreground">
          {t("signatureLabel")}
        </p>
        <p
          className="mt-1.5 min-h-7 font-heading text-xl text-foreground"
          aria-live="polite"
        >
          {/* Keyed remount — the new name fades up; no exit choreography
              to keep in step with fast typing. */}
          <motion.span
            key={fullName || "empty"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR.pop - 0.1, ease: EASE }}
            className="block truncate italic"
          >
            {fullName || "—"}
          </motion.span>
        </p>
      </MotionItem>
    </>
  );
}

// ---------------------------------------------------------------------------
// Stage 2 — Username
// ---------------------------------------------------------------------------

function UsernameStage({
  data,
  set,
  stageError,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  stageError: string | null;
}) {
  const t = useTranslations("SignupWizard");
  const valid = USERNAME_RE.test(data.username);

  // Three handles grown from the name already given — one tap to take.
  const suggestions = useMemo(() => {
    const f = data.firstName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const l = data.lastName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const candidates = [f, f && l ? `${f}${l}` : "", f && l ? `${f}_${l}` : ""];
    return [...new Set(candidates.filter((s) => s.length >= 3 && s !== data.username))].slice(0, 3);
  }, [data.firstName, data.lastName, data.username]);

  return (
    <>
      <MotionItem i={2} className="group flex flex-col gap-2">
        <FieldLabel htmlFor="username">{t("username")} *</FieldLabel>
        <div className="relative">
          <AtSign className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-primary/70" />
          <Input
            id="username"
            value={data.username}
            onChange={(e) =>
              set("username", e.target.value.toLowerCase().replace(/\s/g, ""))
            }
            required
            autoComplete="username"
            className={cn(inputCls, "h-13 pl-11 text-lg")}
          />
          {valid && (
            <CircleCheck className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-primary" />
          )}
        </div>
        <FieldError message={stageError} />
        {valid && (
          <p className="text-xs font-medium text-primary">{t("usernameOk")}</p>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground/80">
          {t("usernameNote")}
        </p>
      </MotionItem>

      {suggestions.length > 0 && (
        <MotionItem i={3} className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("suggestions")}
          </span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set("username", s)}
              className="inline-flex h-8 items-center gap-0.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary-soft hover:text-primary active:translate-y-0"
            >
              <AtSign className="size-3 text-primary/70" />
              {s}
            </button>
          ))}
        </MotionItem>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Stage 3 — About (DOB + gender as segmented chips)
// ---------------------------------------------------------------------------

function AboutStage({
  data,
  set,
  stageError,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  stageError: string | null;
}) {
  const t = useTranslations("SignupWizard");
  const genderOptions: Array<{ value: string; label: string }> = [
    { value: "female", label: t("genderFemale") },
    { value: "male", label: t("genderMale") },
    { value: "nonbinary", label: t("genderNonBinary") },
    { value: "pnts", label: t("genderPNTS") },
  ];

  return (
    <>
      <MotionItem i={2} className="group flex flex-col gap-2">
        <FieldLabel htmlFor="dob">{t("dob")} *</FieldLabel>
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
            className={cn(inputCls, "pl-10")}
          />
        </div>
        <FieldError message={stageError} />
      </MotionItem>

      <MotionItem i={3} className="flex flex-col gap-2">
        <Label className="transition-all duration-200">{t("gender")}</Label>
        <div
          role="radiogroup"
          aria-label={t("gender")}
          className="grid grid-cols-2 gap-2"
        >
          {genderOptions.map((o) => (
            <label
              key={o.value}
              className="flex h-11 cursor-pointer select-none items-center justify-center rounded-xl border border-input bg-card text-sm font-medium text-muted-foreground transition-all hover:border-primary/40 hover:text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:text-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30"
            >
              <input
                type="radio"
                name="gender"
                value={o.value}
                checked={data.gender === o.value}
                onChange={() => set("gender", o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          ))}
        </div>
      </MotionItem>
    </>
  );
}

// ---------------------------------------------------------------------------
// Stage 4 — Email (one oversized field)
// ---------------------------------------------------------------------------

function EmailStage({
  data,
  set,
  stageError,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  stageError: string | null;
}) {
  const t = useTranslations("SignupPage");
  const valid = EMAIL_RE.test(data.email);

  return (
    <MotionItem i={2} className="group flex flex-col gap-3">
      <FieldLabel htmlFor="email">{t("emailLabel")} *</FieldLabel>
      <div className="relative">
        <Mail className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary/70" />
        <Input
          id="email"
          type="email"
          value={data.email}
          onChange={(e) => set("email", e.target.value)}
          required
          autoComplete="email"
          className={cn(inputCls, "h-14 pl-12 text-lg")}
        />
        {valid && (
          <CircleCheck className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-primary" />
        )}
      </div>
      <FieldError message={stageError} />
    </MotionItem>
  );
}

// ---------------------------------------------------------------------------
// Stage 5 — Password
// ---------------------------------------------------------------------------

function PasswordStage({
  data,
  set,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const t = useTranslations("SignupWizard");
  const labels = useTranslations("SignupPage");

  return (
    <>
      <MotionItem i={2} className="group flex flex-col gap-2">
        <FieldLabel htmlFor="password">{labels("passwordLabel")} *</FieldLabel>
        <PasswordInput
          id="password"
          value={data.password}
          onChange={(e) => set("password", e.target.value)}
          required
          autoComplete="new-password"
          className={cn(inputCls, "bg-card")}
        />
        <PasswordStrengthMeter password={data.password} />
        <FieldError
          message={
            data.password.length > 0 && data.password.length < 6
              ? t("errPwShort")
              : null
          }
        />
      </MotionItem>
      <MotionItem i={3} className="group flex flex-col gap-2">
        <FieldLabel htmlFor="confirmPassword">
          {labels("confirmPasswordLabel")} *
        </FieldLabel>
        <div className="relative">
          <PasswordInput
            id="confirmPassword"
            value={data.confirmPassword}
            onChange={(e) => set("confirmPassword", e.target.value)}
            required
            autoComplete="new-password"
            className={cn(inputCls, "bg-card")}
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
      </MotionItem>
    </>
  );
}

// ---------------------------------------------------------------------------
// Stage 6 — OTP
// ---------------------------------------------------------------------------

const otpInputCls =
  "h-13 w-full min-w-0 rounded-xl border border-input bg-card text-center text-lg font-semibold text-foreground outline-none transition-[border-color,box-shadow,background-color] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20";

function OtpStage({
  data,
  otp,
  otpCount,
  otpCountdown,
  otpVerified,
  stageError,
  onOtpChange,
  onOtpKeyDown,
  otpRefs,
  onResend,
  resent,
}: {
  data: WizardData;
  otp: string[];
  otpCount: number;
  otpCountdown: number;
  otpVerified: boolean;
  stageError: string | null;
  onOtpChange: (i: number, raw: string) => void;
  onOtpKeyDown: (i: number, e: React.KeyboardEvent<HTMLInputElement>) => void;
  otpRefs: React.RefObject<Array<HTMLInputElement | null>>;
  onResend: () => void;
  resent: boolean;
}) {
  const t = useTranslations("SignupWizard");

  return (
    <>
      <MotionItem i={2} className="text-sm text-muted-foreground">
        {t("otpLabel")} —{" "}
        <span className="font-medium text-foreground">{data.email}</span>
      </MotionItem>

      <MotionItem
        i={3}
        className="flex gap-2"
        role="group"
        aria-label={t("otpLabel")}
      >
        {Array.from({ length: otpCount }).map((_, i) => {
          const filled = Boolean(otp[i]);
          return (
            <input
              key={i}
              ref={(el) => {
                otpRefs.current[i] = el;
              }}
              value={otp[i] ?? ""}
              onChange={(e) => onOtpChange(i, e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => onOtpKeyDown(i, e)}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label={`${t("otpLabel")} ${i + 1}`}
              maxLength={8}
              style={{ "--i": i } as React.CSSProperties}
              className={cn(
                otpInputCls,
                filled && !otpVerified && "animate-pop",
                otpVerified && "otp-box-success",
              )}
            />
          );
        })}
      </MotionItem>

      <MotionItem i={4} className="-mt-1">
        <FieldError message={stageError} />
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {otpCountdown > 0 ? t("otpResendIn", { seconds: otpCountdown }) : null}
          </span>
          <button
            type="button"
            onClick={onResend}
            disabled={otpCountdown > 0}
            className="font-medium text-primary transition-colors hover:text-primary/80 disabled:opacity-40"
          >
            {t("otpResend")}
          </button>
        </div>
        {resent && (
          <p className="mt-2 text-xs font-medium text-primary">{t("otpResent")}</p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground/80">
          {t("otpLinkNote")}
        </p>
      </MotionItem>
    </>
  );
}

// ---------------------------------------------------------------------------
// Stage 7 — WhatsApp number (channel-connect card)
// ---------------------------------------------------------------------------

function WhatsAppStage({
  data,
  set,
  stageError,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  stageError: string | null;
}) {
  const t = useTranslations("SignupWizard");

  return (
    <MotionItem
      i={2}
      className="rounded-2xl border border-border bg-card-2/60 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <Label htmlFor="whatsapp" className="text-foreground">
          {t("whatsapp")}
        </Label>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          {t("optional")}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {t("st7Desc")}
      </p>

      <div className="mt-4 flex gap-2">
        <Select
          value={data.whatsappDial}
          onValueChange={(v) => set("whatsappDial", v ?? "+880")}
        >
          <SelectTrigger className="h-12 w-[130px] shrink-0 rounded-xl border-input bg-card text-foreground">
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
            className={inputCls}
          />
        </div>
      </div>
      <div className="mt-2">
        <FieldError message={stageError} />
      </div>
    </MotionItem>
  );
}

// ---------------------------------------------------------------------------
// Stage 8 — Optional details + review checklist
// ---------------------------------------------------------------------------

function FinishStage({
  data,
  set,
  saveError,
  fullName,
}: {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  saveError: string | null;
  fullName: string;
}) {
  const t = useTranslations("SignupWizard");

  const genderLabel =
    data.gender === "pnts"
      ? t("genderPNTS")
      : data.gender === "female"
        ? t("genderFemale")
        : data.gender === "male"
          ? t("genderMale")
          : t("genderNonBinary");

  const review: Array<[string, string]> = [
    [t("reviewName"), fullName],
    [t("reviewUsername"), data.username],
    [t("reviewEmail"), data.email],
    [t("reviewWhatsapp"), data.whatsapp ? `${data.whatsappDial} ${data.whatsapp}` : "—"],
    [t("reviewCountry"), data.country || "—"],
    [t("reviewLanguage"), LANGUAGES.find((l) => l.value === data.language)?.label ?? "—"],
    [t("reviewGender"), genderLabel],
    [t("reviewDob"), data.dob || "—"],
    [t("reviewPw"), "••••••••"],
  ];

  return (
    <>
      <MotionItem i={2} className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary-soft text-lg font-semibold text-primary">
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
              set("avatarPreview", file ? URL.createObjectURL(file) : null);
            }}
            className="mt-1.5 block w-full text-xs text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-muted file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-foreground hover:file:bg-accent"
          />
        </div>
      </MotionItem>

      <MotionItem i={3} className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label className="text-muted-foreground">{t("country")}</Label>
          <Select
            value={data.country || undefined}
            onValueChange={(v) => set("country", v ?? "")}
          >
            <SelectTrigger className="h-11 w-full rounded-xl border-input bg-card text-foreground">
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
            <SelectTrigger className="h-11 w-full rounded-xl border-input bg-card text-foreground">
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
      </MotionItem>

      <MotionItem i={4}>
        <label
          htmlFor="emailUpdates"
          className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground"
        >
          <Checkbox
            id="emailUpdates"
            checked={data.emailUpdates}
            onCheckedChange={(checked) => set("emailUpdates", checked === true)}
          />
          {t("prefUpdates")}
        </label>
      </MotionItem>

      {/* Review — a checklist, every row signed off with a tick. */}
      <MotionItem
        i={5}
        className="rounded-2xl border border-border bg-card p-4"
      >
        <h2 className="font-heading text-sm font-semibold text-foreground">
          {t("reviewTitle")}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("reviewDesc")}</p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {review.map(([label, value]) => (
            <div
              key={label}
              className="col-span-2 grid grid-cols-subgrid items-center rounded-lg px-1 py-1 transition-colors hover:bg-primary-soft/50"
            >
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <CircleCheck className="size-3.5 shrink-0 text-primary/50" />
                {label}
              </dt>
              <dd className="truncate text-right font-medium text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </MotionItem>

      {saveError && (
        <MotionItem i={6}>
          <Banner tone="error">{saveError}</Banner>
        </MotionItem>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Registry — the wizard picks by index.
// ---------------------------------------------------------------------------

export interface StageFormProps {
  data: WizardData;
  set: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  stageError: string | null;
  saveError: string | null;
  fullName: string;
  // OTP-stage only
  otp: string[];
  otpCount: number;
  otpCountdown: number;
  otpVerified: boolean;
  resent: boolean;
  onOtpChange: (i: number, raw: string) => void;
  onOtpKeyDown: (i: number, e: React.KeyboardEvent<HTMLInputElement>) => void;
  otpRefs: React.RefObject<Array<HTMLInputElement | null>>;
  onResend: () => void;
}

export function StageForm({
  stage,
  ...props
}: StageFormProps & { stage: number }) {
  switch (stage) {
    case 0:
      return <NameStage data={props.data} set={props.set} />;
    case 1:
      return <UsernameStage data={props.data} set={props.set} stageError={props.stageError} />;
    case 2:
      return <AboutStage data={props.data} set={props.set} stageError={props.stageError} />;
    case 3:
      return <EmailStage data={props.data} set={props.set} stageError={props.stageError} />;
    case 4:
      return <PasswordStage data={props.data} set={props.set} />;
    case 5:
      return (
        <OtpStage
          data={props.data}
          otp={props.otp}
          otpCount={props.otpCount}
          otpCountdown={props.otpCountdown}
          otpVerified={props.otpVerified}
          stageError={props.stageError}
          onOtpChange={props.onOtpChange}
          onOtpKeyDown={props.onOtpKeyDown}
          otpRefs={props.otpRefs}
          onResend={props.onResend}
          resent={props.resent}
        />
      );
    case 6:
      return <WhatsAppStage data={props.data} set={props.set} stageError={props.stageError} />;
    default:
      return (
        <FinishStage
          data={props.data}
          set={props.set}
          saveError={props.saveError}
          fullName={props.fullName}
        />
      );
  }
}
