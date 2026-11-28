"use client";

// The signup experience's two-column frame. Owns everything that must
// persist across steps (logo, progress, the nav row) and everything
// that must transition between steps (the form half and the brand
// half, each with a direction-aware AnimatePresence).
//
// Direction contract: the wizard sets `direction` (+1 continue /
// −1 back) and both columns enter from that side — the form slides
// further than the panel, which reads as parallax. Reduced-motion
// users get a plain short fade instead.

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  AtSign,
  CalendarDays,
  CircleCheck,
  Mail,
  Lock,
  Phone,
  User,
} from "lucide-react";
import { DUR, EASE, SHIFT, STAGE_ACCENTS } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";
import { WatKitLogo } from "@/components/brand/logo";
import { ModeToggle } from "@/components/layout/mode-toggle";
import { SidePanel, type SideProps } from "@/components/auth/signup/side-panels";
import { ShakeBox } from "@/components/auth/signup/stage-forms";

const TOTAL_STAGES = STAGE_ACCENTS.length;

// Direction-aware variants for both columns.
const stepVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? SHIFT.form : -SHIFT.form,
    scale: 0.985,
    filter: "blur(6px)",
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: DUR.enter, ease: EASE },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? -SHIFT.form : SHIFT.form,
    scale: 0.985,
    filter: "blur(6px)",
    transition: { duration: DUR.exit, ease: "easeIn" as const },
  }),
};

const sideVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? SHIFT.side : -SHIFT.side,
    scale: 0.97,
    filter: "blur(4px)",
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: DUR.enter, ease: EASE, delay: 0.05 },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? -SHIFT.side : SHIFT.side,
    scale: 0.97,
    transition: { duration: DUR.exit, ease: "easeIn" as const },
  }),
};

// Reduced motion: same choreography, but opacity-only and quick.
const fadeVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.25 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

const FILLED_SHADOW =
  "0 0 10px color-mix(in srgb, var(--primary) 40%, transparent)";

// Film grain — the texture that keeps big gradients from looking flat.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

// Compact per-stage identity for the mobile banner strip.
const MOBILE_ICONS = [User, AtSign, CalendarDays, Mail, Lock, Mail, Phone, CircleCheck];

export interface SignupShellProps {
  stage: number;
  /** +1 continue, −1 back — both columns enter from that side. */
  direction: number;
  shaking: boolean;
  onBack: () => void;
  /** Per-stage left content (header, banners, fields). */
  children: React.ReactNode;
  /** Persistent nav row (primary button + sign-in link). */
  nav: React.ReactNode;
  /** Live wizard data for the brand-half panel. */
  side: SideProps;
}

export function SignupShell({
  stage,
  direction,
  shaking,
  onBack,
  children,
  nav,
  side,
}: SignupShellProps) {
  const wizardT = useTranslations("SignupWizard");
  const sideT = useTranslations("SignupSide");
  const reduce = useReducedMotion();
  const accent = STAGE_ACCENTS[stage];

  const variants = useMemo(
    () => (reduce ? fadeVariants : stepVariants),
    [reduce],
  );
  const sideV = useMemo(() => (reduce ? fadeVariants : sideVariants), [reduce]);

  const MobileIcon = MOBILE_ICONS[stage] ?? CircleCheck;

  return (
    <div className="relative min-h-screen overflow-hidden bg-background lg:grid lg:grid-cols-[1fr_1.1fr]">
      {/* ------------------------------------------------ form half */}
      <div className="relative flex min-h-screen flex-col px-6 py-8 sm:px-10 lg:min-h-0 lg:px-14">
        {/* One restrained decoration — soft accent wash in the corner. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full opacity-70"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
          }}
        />

        <div className="relative flex h-12 items-center justify-between">
          <WatKitLogo markSize={30} />
          <ModeToggle className="size-10 rounded-full border border-border bg-card shadow-sm" />
        </div>

        {/* Mobile: the brand half collapses into this accent strip. */}
        <div className="relative mt-5 lg:hidden">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={stage}
              custom={direction}
              variants={sideV}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex items-center gap-3 overflow-hidden rounded-2xl border border-primary/15 px-4 py-3"
              style={{ background: accent.tint }}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card shadow-sm">
                <MobileIcon className="size-4.5 text-primary" />
              </span>
              <p className="text-sm text-muted-foreground">
                {sideT(`s${stage + 1}Caption`)}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Progress — persistent position, animated fill + counter. */}
        <div className="relative mt-5">
          <div className="flex items-center justify-between">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={stage}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="text-xs font-medium text-muted-foreground"
              >
                {wizardT("stepOf", { current: stage + 1, total: TOTAL_STAGES })}
              </motion.span>
            </AnimatePresence>
            {stage > 0 && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                {wizardT("back")}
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
            {STAGE_ACCENTS.map((_, i) => (
              <motion.span
                key={i}
                initial={false}
                animate={{ scaleX: i <= stage ? 1 : 0 }}
                transition={{ duration: 0.5, ease: EASE, delay: i === stage ? 0.15 : 0 }}
                className={cn(
                  "h-1.5 flex-1 origin-left rounded-full",
                  i <= stage ? "bg-primary" : "bg-border",
                )}
                style={i === stage ? { boxShadow: FILLED_SHADOW } : undefined}
              />
            ))}
          </div>
        </div>

        {/* The stage itself — keyed, direction-aware, min-heighted so
            short steps don't bounce the nav row. */}
        <div className="relative flex flex-1 items-start justify-center py-8">
          <div className="w-full max-w-md">
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={stage}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                className="min-h-[420px]"
              >
                <ShakeBox shaking={shaking}>{children}</ShakeBox>
              </motion.div>
            </AnimatePresence>
            {nav}
          </div>
        </div>
      </div>

      {/* --------------------------------------------- brand half */}
      <div
        className="relative hidden flex-col items-center justify-center overflow-hidden border-t border-border px-6 py-14 lg:flex lg:min-h-screen lg:border-l lg:border-t-0 lg:p-12"
        style={{ background: accent.tint }}
      >
        {/* Ambient layers — drifting aurora, grain, vignette. */}
        <div
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute -right-44 -top-44 size-[560px] rounded-full opacity-90"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
            filter: "blur(18px)",
          }}
        />
        <div
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute -bottom-56 -left-28 size-[460px] rounded-full opacity-80"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
            filter: "blur(22px)",
            animationDelay: "-14s",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
          style={{ backgroundImage: GRAIN, backgroundSize: "180px 180px" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(115% 115% at 50% 46%, transparent 62%, color-mix(in srgb, var(--primary) 12%, transparent) 100%)",
          }}
        />

        {/* The stage's own world — crossfades with a parallax lean. */}
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={stage}
            custom={direction}
            variants={sideV}
            initial="enter"
            animate="center"
            exit="exit"
            className="relative z-10 flex w-full justify-center"
          >
            <SidePanel stage={stage} {...side} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
