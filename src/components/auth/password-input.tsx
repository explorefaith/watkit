"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";

// Password field with a visibility toggle and the leading lock icon,
// shared by every auth form (login, signup, reset). The toggle is a
// real button with a localized label so screen readers announce the
// destination state, not just "button".
//
// Everything visual is token-driven — the field follows light/dark
// and the accent theme like the rest of the form.

export function PasswordInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  const t = useTranslations("AuthShell");
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? t("hidePassword") : t("showPassword");

  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type={visible ? "text" : "password"}
        className={`h-11 rounded-xl bg-card pl-10 pr-12 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20 ${className ?? ""}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={toggleLabel}
        title={toggleLabel}
        className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

// Three-segment strength meter shown under the signup password field.
// Deliberately coarse — it guides, it doesn't audit. 0 = empty, so the
// meter renders nothing until the user types.
export function passwordStrength(password: string): 0 | 1 | 2 | 3 {
  if (password.length === 0) return 0;
  if (password.length < 6) return 1;
  const hasDigit = /\d/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);
  if (password.length >= 10 && hasDigit && hasLetter) return 3;
  if (password.length >= 8) return 2;
  return 1;
}

export function PasswordStrengthMeter({
  password,
}: {
  password: string;
}) {
  const t = useTranslations("AuthShell");
  const score = passwordStrength(password);
  if (score === 0) return null;

  const labelKey =
    score === 1 ? "pwWeak" : score === 2 ? "pwFair" : "pwStrong";
  const barColor =
    score === 1
      ? "bg-status-critical"
      : score === 2
        ? "bg-status-warning"
        : "bg-primary";

  return (
    <div className="flex items-center gap-2.5">
      <div className="flex flex-1 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((seg) => (
          <span
            key={seg}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              seg <= score ? barColor : "bg-border"
            }`}
          />
        ))}
      </div>
      <span
        className={`text-xs font-medium ${
          score === 1
            ? "text-status-critical"
            : score === 2
              ? "text-status-warning"
              : "text-primary"
        }`}
      >
        {t(labelKey)}
      </span>
    </div>
  );
}
