"use client";

// The right-hand brand half, rebuilt as eight small worlds — one per
// signup stage. Each panel is a miniature of the product moment the
// stage unlocks, painted entirely from live theme tokens (so dark
// mode and the accent picker repaint everything), decorated with one
// bespoke shape per stage and animated with transform/opacity only.
//
// Panels are pure presentation — they read wizard data through props
// and never touch the backend.

import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import {
  AtSign,
  CheckCheck,
  Inbox,
  Camera,
  Lock,
  Mail,
  MessageCircle,
  MessageSquareText,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { DUR, EASE, STAGE_ACCENTS } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";
import { WatKitMark } from "@/components/brand/logo";
import { ageFromDob, type WizardData } from "@/components/auth/signup/signup-data";

export interface SideProps {
  data: WizardData;
  /** 0–3 password score, mirrored live into the vault panel. */
  strength: 0 | 1 | 2 | 3;
  /** True the moment the OTP verifies — drives the wave. */
  otpVerified: boolean;
  otpCount: number;
}

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Gentle infinite float — off entirely for reduced-motion users. */
function Float({
  delay = 0,
  duration = 5,
  className,
  children,
}: {
  delay?: number;
  duration?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      animate={reduce ? undefined : { y: [0, -6, 0] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

/** One-line caption with a brand dot — the panel's quiet narrator. */
function PanelCaption({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />
      {children}
    </p>
  );
}

/** The glass card every panel builds on, with its stage halo. */
function PanelCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative w-full max-w-md">
      <div
        aria-hidden="true"
        className="absolute -inset-5 rounded-[28px] opacity-80"
        style={{
          background:
            "radial-gradient(62% 62% at 50% 42%, var(--primary-soft-2), transparent)",
          filter: "blur(16px)",
        }}
      />
      <div className={cn("glass-strong relative overflow-hidden rounded-2xl p-6", className)}>
        {children}
      </div>
    </div>
  );
}

/** Springy entrance for panel innards — pop-in with a soft settle. */
function Pop({
  delay = 0,
  y = 10,
  className,
  children,
}: {
  delay?: number;
  y?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: DUR.pop, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Decorative shape layers — one per stage, all aria-hidden
// ---------------------------------------------------------------------------

function DecoShape({ kind }: { kind: (typeof STAGE_ACCENTS)[number]["shape"] }) {
  const reduce = useReducedMotion();
  switch (kind) {
    case "blob":
      return (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-24 size-96 rounded-[42%_58%_55%_45%/48%_42%_58%_52%] opacity-60"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent 72%)",
          }}
          animate={reduce ? undefined : { scale: [1, 1.08, 1], rotate: [0, 8, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      );
    case "grid":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in srgb, var(--primary) 22%, transparent) 1.4px, transparent 1.4px)",
            backgroundSize: "26px 26px",
            maskImage:
              "radial-gradient(70% 60% at 70% 40%, black 30%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(70% 60% at 70% 40%, black 30%, transparent 100%)",
          }}
        />
      );
    case "rings":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-24 size-[420px]"
        >
          {[1, 0.72, 0.46].map((s, i) => (
            <motion.span
              key={s}
              className="absolute inset-0 rounded-full border"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--primary) 18%, transparent)",
                inset: `${(1 - s) * 150}px`,
              }}
              animate={reduce ? undefined : { scale: [1, 1.04, 1], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 9, delay: i * 1.6, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}
        </div>
      );
    case "beams":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {[0, 1].map((i) => (
            <span
              key={i}
              className="absolute top-[-20%] h-[140%] w-40 -rotate-[24deg] opacity-45"
              style={{
                left: `${34 + i * 26}%`,
                background:
                  "linear-gradient(180deg, transparent, color-mix(in srgb, var(--primary) 16%, transparent), transparent)",
              }}
            />
          ))}
        </div>
      );
    case "arcs":
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-1/2 size-[380px] -translate-y-1/2"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute right-0 top-0 h-full w-full rounded-full"
              style={{
                border: "2px solid color-mix(in srgb, var(--primary) 16%, transparent)",
                inset: `${i * 44}px 0 ${i * 44}px auto`,
                borderLeftColor: "transparent",
                borderLeftStyle: "hidden",
                clipPath: "inset(0 0 0 50%)",
              }}
            />
          ))}
        </div>
      );
    case "pulse":
      return (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[30%] size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70"
          style={{
            background:
              "radial-gradient(closest-side, color-mix(in srgb, var(--primary) 26%, transparent), transparent 70%)",
          }}
          animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.5, 0.85, 0.5] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
      );
    case "circuit":
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
          preserveAspectRatio="none"
          viewBox="0 0 400 400"
        >
          {[
            "M40 320 H140 L170 290 H340",
            "M0 120 H90 L120 150 H240",
            "M300 0 V70 L260 110 V180",
          ].map((d, i) => (
            <g key={i}>
              <path
                d={d}
                fill="none"
                stroke="color-mix(in srgb, var(--primary) 30%, transparent)"
                strokeWidth="1.5"
                strokeDasharray="5 7"
                style={
                  reduce
                    ? undefined
                    : {
                        animation: `wk-march 1.6s linear infinite`,
                        animationDelay: `${i * 0.4}s`,
                      }
                }
              />
              <circle
                cx={i === 0 ? 340 : i === 1 ? 240 : 260}
                cy={i === 0 ? 290 : i === 1 ? 150 : 180}
                r="3"
                fill="color-mix(in srgb, var(--primary) 45%, transparent)"
              />
            </g>
          ))}
        </svg>
      );
    case "rays":
      return (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[42%] size-[560px] -translate-x-1/2 -translate-y-1/2 opacity-50"
          style={{
            background:
              "conic-gradient(from 0deg, transparent 0deg, color-mix(in srgb, var(--primary) 10%, transparent) 12deg, transparent 24deg, transparent 48deg, color-mix(in srgb, var(--primary) 10%, transparent) 60deg, transparent 72deg, transparent 96deg, color-mix(in srgb, var(--primary) 10%, transparent) 108deg, transparent 120deg, transparent 144deg, color-mix(in srgb, var(--primary) 10%, transparent) 156deg, transparent 168deg, transparent 192deg, color-mix(in srgb, var(--primary) 10%, transparent) 204deg, transparent 216deg, transparent 240deg, color-mix(in srgb, var(--primary) 10%, transparent) 252deg, transparent 264deg, transparent 288deg, color-mix(in srgb, var(--primary) 10%, transparent) 300deg, transparent 312deg, transparent 336deg, color-mix(in srgb, var(--primary) 10%, transparent) 348deg, transparent 360deg)",
            maskImage: "radial-gradient(closest-side, black 20%, transparent 90%)",
            WebkitMaskImage: "radial-gradient(closest-side, black 20%, transparent 90%)",
          }}
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
        />
      );
  }
}

// Marching ants for the circuit lines (CSS keyframe, transform-free).
// Registered once via a tiny injected style — Tailwind utilities can't
// express stroke-dashoffset keyframes.
const MARCH_STYLE_ID = "wk-march-style";
if (typeof document !== "undefined" && !document.getElementById(MARCH_STYLE_ID)) {
  const style = document.createElement("style");
  style.id = MARCH_STYLE_ID;
  style.textContent =
    "@keyframes wk-march { to { stroke-dashoffset: -24; } } " +
    "@media (prefers-reduced-motion: reduce) { " +
    "[aria-hidden] path { animation: none !important; } }";
  document.head.appendChild(style);
}

// ---------------------------------------------------------------------------
// Stage 1 — the profile card takes shape from the typed name
// ---------------------------------------------------------------------------

function SideName({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const initials =
    ((data.firstName[0] ?? "") + (data.lastName[0] ?? "")).toUpperCase() || "?";
  const fullName = `${data.firstName} ${data.lastName}`.trim();

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <PanelCard>
          <div className="flex items-center gap-4">
            <motion.span
              key={initials}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
              className="flex size-16 shrink-0 items-center justify-center rounded-full text-2xl font-semibold text-primary-foreground"
              style={{
                background:
                  "linear-gradient(145deg, color-mix(in srgb, var(--primary) 72%, #ffffff), var(--primary))",
              }}
            >
              {initials}
            </motion.span>
            <div className="min-w-0 flex-1">
              <p
                className="truncate font-heading text-xl font-semibold text-foreground"
                aria-live="polite"
              >
                {fullName || "—"}
              </p>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">
                <span className="size-1.5 rounded-full bg-primary" />
                {t("s1NewHere")}
              </span>
            </div>
            <WatKitMark size={26} className="shrink-0 opacity-80" />
          </div>

          <div className="mt-5 border-t border-border pt-4">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <MessageSquareText className="size-4 text-primary/70" />
              <span className="truncate">
                {t("s1Caption")}
              </span>
            </div>
          </div>
        </PanelCard>
      </Pop>
      <Float delay={0.6}>
        <PanelCaption>{t("s1Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 2 — the handle customers will meet in a chat thread
// ---------------------------------------------------------------------------

function SideUsername({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const authT = useTranslations("AuthShell");
  const handle = data.username ? `@${data.username}` : "@username";

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <PanelCard className="w-[320px] max-w-full">
          {/* Customer bubble */}
          <div className="max-w-[85%]">
            <div className="rounded-xl rounded-bl-sm bg-muted px-3.5 py-2.5 text-sm text-foreground">
              {authT("msgNazia")}
            </div>
          </div>
          {/* The user's agent bubble, signed with the handle */}
          <div className="ml-auto mt-3 max-w-[85%]">
            <div className="mb-1 flex items-center justify-end gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                <AtSign className="size-3" />
                {handle.slice(1) || "username"}
              </span>
            </div>
            <div
              className="rounded-xl rounded-br-sm px-3.5 py-2.5 text-sm text-primary-foreground"
              style={{ background: "var(--primary)" }}
            >
              <div className="flex items-end gap-2">
                <span>{authT("msgReply")}</span>
                <CheckCheck className="size-3.5 shrink-0 text-primary-foreground/70" />
              </div>
            </div>
          </div>
          {/* Typing dots — the inbox is alive */}
          <div className="mt-3 flex items-center gap-1.5 pl-1">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="size-1.5 rounded-full bg-muted-foreground/60"
                animate={{ opacity: [0.3, 1, 0.3], scale: [0.9, 1.15, 0.9] }}
                transition={{
                  duration: 1.4,
                  delay: i * 0.22,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
          </div>
        </PanelCard>
      </Pop>
      <Float delay={0.5}>
        <PanelCaption>{t("s2Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 3 — the about card fills in as the details arrive
// ---------------------------------------------------------------------------

function SideAbout({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const wizardT = useTranslations("SignupWizard");
  const age = ageFromDob(data.dob);

  const genderLabel =
    data.gender === "pnts"
      ? wizardT("genderPNTS")
      : data.gender === "female"
        ? wizardT("genderFemale")
        : data.gender === "male"
          ? wizardT("genderMale")
          : wizardT("genderNonBinary");

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <PanelCard className="w-[320px] max-w-full">
          <p className="font-heading text-base font-semibold text-foreground">
            {t("s3Caption")}
          </p>

          <div className="mt-4 space-y-3">
            {/* Birthday row — appears once a date is chosen */}
            {data.dob && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: DUR.pop, ease: EASE }}
                className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5"
              >
                <span className="text-xs text-muted-foreground">
                  {wizardT("dob")}
                </span>
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  {data.dob}
                  {age !== null && (
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                      {t("s3Age", { age })}
                    </span>
                  )}
                </span>
              </motion.div>
            )}
            {/* Gender chip — appears once picked */}
            {data.gender && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: DUR.pop, ease: EASE }}
                className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5"
              >
                <span className="text-xs text-muted-foreground">
                  {wizardT("gender")}
                </span>
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">
                  {genderLabel}
                </span>
              </motion.div>
            )}
          </div>

          {/* Placeholder rows waiting for their moment */}
          {!data.dob && (
            <div className="mt-4 h-11 animate-pulse rounded-xl border border-dashed border-border bg-card/60" />
          )}
        </PanelCard>
      </Pop>
      <Float delay={0.7}>
        <PanelCaption>{t("s3Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 4 — the verification mail flying into the inbox
// ---------------------------------------------------------------------------

function SideEmail({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const reduce = useReducedMotion();

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <div className="relative w-[320px] max-w-full">
          {/* Envelope — drops into the slot on entry */}
          <motion.div
            className="relative z-10 mx-auto w-fit"
            initial={{ y: -34, opacity: 0, rotate: -6 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.15 }}
          >
            <Float duration={6}>
              <svg width="120" height="86" viewBox="0 0 120 86" fill="none" aria-hidden="true">
                <rect x="6" y="18" width="108" height="62" rx="10" fill="var(--card)" stroke="color-mix(in srgb, var(--primary) 35%, transparent)" strokeWidth="2" />
                <path d="M6 30 L54 62 a8 8 0 0 0 12 0 L114 30" stroke="color-mix(in srgb, var(--primary) 45%, transparent)" strokeWidth="2" fill="none" strokeLinecap="round" />
                <circle cx="60" cy="12" r="9" fill="var(--primary)" />
                <path d="M56.5 12 l2.5 2.5 4.5-5" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Float>
          </motion.div>

          {/* The mail card sliding out beneath it */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR.pop, delay: 0.55, ease: EASE }}
            className="glass-strong -mt-5 rounded-2xl p-4"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Mail className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {t("s4Subject")}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {data.email || "you@example.com"}
                </p>
              </div>
              {/* The code, shimmering while it travels */}
              <div className="flex gap-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <motion.span
                    key={i}
                    className="size-2 rounded-full bg-primary"
                    animate={reduce ? undefined : { opacity: [0.25, 1, 0.25] }}
                    transition={{
                      duration: 1.6,
                      delay: i * 0.18,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </Pop>
      <Float delay={0.8}>
        <PanelCaption>{t("s4Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 5 — the vault, mirroring the live password strength
// ---------------------------------------------------------------------------

function SidePassword({ strength }: SideProps) {
  const t = useTranslations("SignupSide");

  const barColor =
    strength === 1
      ? "var(--status-critical)"
      : strength === 2
        ? "var(--status-warning)"
        : "var(--primary)";

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <PanelCard className="w-[320px] max-w-full">
          <div className="flex items-center gap-3.5">
            <motion.span
              className="icon-chip size-12"
              animate={strength > 0 ? { scale: [1, 1.08, 1] } : undefined}
              transition={{ duration: 0.4 }}
            >
              <Lock className="size-5" />
            </motion.span>
            <div>
              <p className="font-heading text-base font-semibold text-foreground">
                {t("s5VaultTitle")}
              </p>
              <p className="text-xs text-muted-foreground">{t("s5Caption")}</p>
            </div>
          </div>

          {/* Three vault bars — the same score the meter shows */}
          <div className="mt-5 flex gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((seg) => (
              <span key={seg} className="h-2 flex-1 overflow-hidden rounded-full bg-border">
                <motion.span
                  className="block h-full w-full origin-left rounded-full"
                  style={{ background: barColor }}
                  initial={false}
                  animate={{ scaleX: seg <= strength ? 1 : 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                />
              </span>
            ))}
          </div>

          {/* Shield seals shut once the password passes */}
          <motion.div
            className="mt-5 flex items-center justify-center"
            initial={false}
            animate={{
              scale: strength === 3 ? [1, 1.15, 1] : 1,
              opacity: strength === 3 ? 1 : 0.35,
            }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <ShieldCheck
              className="size-7"
              style={{ color: strength === 3 ? "var(--primary)" : "var(--muted-foreground)" }}
            />
          </motion.div>
        </PanelCard>
      </Pop>
      <Float delay={0.6}>
        <PanelCaption>{t("s5Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 6 — the code streaming in, wave on verify
// ---------------------------------------------------------------------------

function SideOtp({ otpCount, otpVerified }: SideProps) {
  const t = useTranslations("SignupSide");
  const reduce = useReducedMotion();
  const slots = Math.max(6, otpCount);

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <PanelCard className="w-[320px] max-w-full">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Mail className="size-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {t("s6MailTitle")}
              </p>
              <p className="text-xs text-muted-foreground">{t("s6Caption")}</p>
            </div>
          </div>

          {/* Mock code strip — digits keep arriving; the real verify
              sweeps a green wave across the actual boxes on the left. */}
          <div className="mt-5 flex gap-1.5">
            {Array.from({ length: slots }).map((_, i) => (
              <motion.span
                key={i}
                className={cn(
                  "flex h-10 flex-1 items-center justify-center rounded-lg border text-sm font-semibold",
                  otpVerified
                    ? "border-primary/45 bg-primary-soft text-primary"
                    : "border-border bg-card text-foreground",
                )}
                initial={{ opacity: 0.25 }}
                animate={
                  otpVerified
                    ? { opacity: 1, scale: [1, 1.12, 1] }
                    : reduce
                      ? { opacity: 0.6 }
                      : { opacity: [0.25, 0.9, 0.25], scale: [0.96, 1.06, 0.96] }
                }
                transition={{
                  duration: otpVerified ? 0.5 : 2.4,
                  delay: otpVerified ? i * 0.05 : i * 0.28,
                  repeat: otpVerified ? 0 : Infinity,
                  ease: "easeInOut",
                }}
              >
                {otpVerified ? "✓" : "•"}
              </motion.span>
            ))}
          </div>
        </PanelCard>
      </Pop>
      <Float delay={0.7}>
        <PanelCaption>{t("s6Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 7 — the channel wire-up, hub to WhatsApp
// ---------------------------------------------------------------------------

function SideWhatsapp({ data }: SideProps) {
  const t = useTranslations("SignupSide");
  const reduce = useReducedMotion();
  const number = data.whatsapp
    ? `${data.whatsappDial} ${data.whatsapp}`
    : null;

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <PanelCard className="w-[340px] max-w-full">
          {/* Hub → WhatsApp */}
          <div className="relative flex items-center justify-between px-2 py-3">
            <span className="flex size-13 items-center justify-center rounded-2xl bg-card shadow-sm ring-1 ring-border">
              <WatKitMark size={26} />
            </span>

            {/* The wire — dashes march while connecting */}
            <div className="relative mx-3 h-8 min-w-0 flex-1">
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
                <path
                  d="M0 16 H100"
                  fill="none"
                  stroke="color-mix(in srgb, var(--primary) 45%, transparent)"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                  style={reduce ? undefined : { animation: "wk-march 1s linear infinite" }}
                />
              </svg>
              {/* Pulse travelling along the wire */}
              {!reduce && (
                <motion.span
                  className="absolute top-1/2 size-2 -translate-y-1/2 rounded-full bg-primary"
                  animate={{ left: ["4%", "92%"], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                />
              )}
            </div>

            <span
              className="flex size-13 items-center justify-center rounded-2xl text-primary-foreground shadow-md"
              style={{
                background:
                  "linear-gradient(145deg, color-mix(in srgb, var(--primary) 72%, #ffffff), var(--primary))",
              }}
            >
              <Phone className="size-6" />
            </span>
          </div>

          {/* Status chip flips to Connected once a number exists */}
          <div className="mt-4 flex items-center justify-center">
            {number ? (
              <motion.span
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary"
              >
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-primary" />
                </span>
                {t("s7Connected")} — {number}
              </motion.span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                {t("s7Connect")}
              </span>
            )}
          </div>

          {/* More channels, later — honest ghosts, not promises */}
          <div className="mt-5 flex items-center gap-2 border-t border-border pt-4">
            {[Camera, MessageCircle].map((Icon, i) => (
              <span
                key={i}
                className="flex size-9 items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground/60"
                title={t("s7Later")}
              >
                <Icon className="size-4" />
              </span>
            ))}
            <span className="text-xs text-muted-foreground/80">{t("s7Later")}</span>
          </div>
        </PanelCard>
      </Pop>
      <Float delay={0.5}>
        <PanelCaption>{t("s7Caption")}</PanelCaption>
      </Float>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 8 — you're all set: confetti, check draw, dashboard tiles
// ---------------------------------------------------------------------------

// Deterministic confetti — SSR and client must agree, so no Math.random.
const CONFETTI = [
  { x: -110, y: -150, r: 210, c: "var(--primary)", s: 7, d: 0 },
  { x: 90, y: -170, r: -160, c: "color-mix(in srgb, var(--primary) 55%, #ffffff)", s: 6, d: 0.05 },
  { x: -60, y: -190, r: 90, c: "var(--status-warning)", s: 5, d: 0.1 },
  { x: 140, y: -120, r: 45, c: "var(--primary)", s: 6, d: 0.12 },
  { x: -150, y: -60, r: -80, c: "color-mix(in srgb, var(--primary) 40%, #ffffff)", s: 7, d: 0.16 },
  { x: 60, y: -200, r: 120, c: "var(--primary)", s: 5, d: 0.2 },
  { x: -20, y: -210, r: -200, c: "var(--status-warning)", s: 6, d: 0.24 },
  { x: 170, y: -40, r: 150, c: "color-mix(in srgb, var(--primary) 65%, #ffffff)", s: 5, d: 0.28 },
  { x: -180, y: 20, r: 60, c: "var(--primary)", s: 6, d: 0.32 },
  { x: 30, y: -160, r: -100, c: "color-mix(in srgb, var(--primary) 30%, #ffffff)", s: 7, d: 0.36 },
  { x: -90, y: 60, r: 180, c: "var(--status-warning)", s: 5, d: 0.4 },
  { x: 120, y: 70, r: -60, c: "var(--primary)", s: 6, d: 0.44 },
  { x: 0, y: -140, r: 30, c: "color-mix(in srgb, var(--primary) 50%, #ffffff)", s: 5, d: 0.5 },
  { x: -40, y: 100, r: -140, c: "var(--primary)", s: 6, d: 0.54 },
] as const;

function SideFinish() {
  const t = useTranslations("SignupSide");
  const reduce = useReducedMotion();

  return (
    <div className="flex flex-col items-center gap-7">
      <Pop>
        <div className="relative">
          {/* Confetti — one orchestrated burst on entry */}
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-8">
            {CONFETTI.map((c, i) => (
              <motion.span
                key={i}
                className="absolute rounded-[2px]"
                style={{ width: c.s, height: c.s * 1.6, background: c.c }}
                initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
                animate={
                  reduce
                    ? { opacity: 0 }
                    : { x: c.x, y: c.y, rotate: c.r, opacity: [0, 1, 1, 0] }
                }
                transition={{ duration: 1.5, delay: 0.25 + c.d, ease: "easeOut" }}
              />
            ))}
          </div>

          <PanelCard className="w-[340px] max-w-full">
            {/* Check seal — the circle and tick draw themselves */}
            <div className="flex items-center gap-4">
              <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden="true">
                <motion.circle
                  cx="26"
                  cy="26"
                  r="23"
                  stroke="var(--primary)"
                  strokeWidth="2.5"
                  fill="color-mix(in srgb, var(--primary) 8%, var(--card))"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.7, ease: EASE }}
                />
                <motion.path
                  d="M16 27 L23 34 L37 19"
                  stroke="var(--primary)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, ease: EASE, delay: 0.55 }}
                />
              </svg>
              <div>
                <p className="font-heading text-lg font-semibold text-foreground">
                  {t("s8Caption")}
                </p>
                <p className="text-xs text-muted-foreground">{t("s8Ready")}</p>
              </div>
            </div>

            {/* The dashboard, foreshadowed in three tiles */}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { icon: Inbox, label: t("s8TileInbox"), dot: 3 },
                { icon: Users, label: t("s8TileContacts"), dot: 0 },
                { icon: MessageSquareText, label: t("s8TilePipelines"), dot: 0 },
              ].map((tile, i) => (
                <motion.div
                  key={tile.label}
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: DUR.pop, delay: 0.8 + i * 0.14, ease: EASE }}
                  className="relative flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card px-2 py-3"
                >
                  <tile.icon className="size-4 text-primary" />
                  <span className="truncate text-[10px] font-medium text-muted-foreground">
                    {tile.label}
                  </span>
                  {tile.dot > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground">
                      {tile.dot}
                    </span>
                  )}
                </motion.div>
              ))}
            </div>
          </PanelCard>
        </div>
      </Pop>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Registry — the shell picks by stage and paints the accent.
// ---------------------------------------------------------------------------

export function SidePanel({ stage, ...props }: SideProps & { stage: number }) {
  const accent = STAGE_ACCENTS[stage];
  return (
    <>
      <DecoShape kind={accent.shape} />
      <div className="relative z-10 flex w-full flex-col items-center">
        {stage === 0 ? (
          <SideName {...props} />
        ) : stage === 1 ? (
          <SideUsername {...props} />
        ) : stage === 2 ? (
          <SideAbout {...props} />
        ) : stage === 3 ? (
          <SideEmail {...props} />
        ) : stage === 4 ? (
          <SidePassword {...props} />
        ) : stage === 5 ? (
          <SideOtp {...props} />
        ) : stage === 6 ? (
          <SideWhatsapp {...props} />
        ) : (
          <SideFinish />
        )}
      </div>
    </>
  );
}
