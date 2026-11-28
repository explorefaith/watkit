"use client";

// The marketing landing — the front door of WatKit.
//
// Style follows the InstaMation reference the client picked: a
// floating glass pill navbar, an atmospheric hero with a floating
// glass chat card, bold sans headlines where a green italic-serif
// line carries the emotional half, hairline feature grids with
// glowing gradient icon chips, and rounded-full pill buttons.
// The atmosphere and glass are painted from the live theme tokens,
// so the whole page follows light/dark and the accent picker.

import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCheck,
  GitBranch,
  KeyRound,
  MessageSquare,
  Radio,
  ShieldCheck,
  TerminalSquare,
  Zap,
} from "lucide-react";
import { WatKitLogo, WatKitMark } from "@/components/brand/logo";
import { ModeToggle } from "@/components/layout/mode-toggle";

const NAV = [
  { href: "#features", key: "navFeatures" },
  { href: "#how", key: "navHow" },
] as const;

function GlassNavbar() {
  const t = useTranslations("Landing");
  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4">
      <div className="glass mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full pl-5 pr-2.5">
        <Link href="/" aria-label="WatKit">
          <WatKitLogo />
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <ModeToggle className="rounded-full" />
          <a
            href="https://github.com/explorearafat/watkit"
            target="_blank"
            rel="noreferrer"
            aria-label={t("navGitHub")}
            className="hidden h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:flex"
          >
            <GitBranch className="size-4.5" />
          </a>
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-full bg-primary px-4.5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            {t("navCta")}
          </Link>
        </div>
      </div>
    </header>
  );
}

function HeroChatCard() {
  const t = useTranslations("Landing");
  return (
    <div className="glass-strong w-full max-w-sm rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          N
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-foreground">
              {t("heroCardName")}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {t("heroCardTime")}
            </span>
          </p>
          <p className="truncate text-sm text-foreground">
            {t("heroCardMsg")}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
          <CheckCheck className="size-3" />
          {t("heroCardBadge")}
        </span>
      </div>
      <div className="mt-3 flex items-end justify-end">
        <div className="max-w-[85%] rounded-xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
          <p className="text-[10px] uppercase tracking-wide text-primary-foreground/70">
            {t("heroCardReplyLabel")}
          </p>
          <p>{t("heroCardReply")}</p>
        </div>
      </div>
      <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
        {t("heroCardFoot")}
      </p>
    </div>
  );
}

function Hero() {
  const t = useTranslations("Landing");
  return (
    <section className="relative overflow-hidden pt-40 pb-28">
      {/* Atmosphere — painted from theme tokens so dark mode stays calm. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--primary) 10%, var(--background)) 0%, color-mix(in srgb, var(--primary) 4%, var(--background)) 52%, color-mix(in srgb, var(--primary) 16%, var(--background)) 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 42% at 74% 8%, color-mix(in srgb, var(--primary) 16%, transparent) 0%, transparent 70%)",
          }}
        />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium text-foreground">
            <WatKitMark size={16} />
            {t("badge")}
          </span>

          <h1 className="mt-6 text-5xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
            {t.rich("heroTitle", {
              mark: (chunks) => (
                <span className="text-primary">{chunks}</span>
              ),
              accent: (chunks) => (
                <em className="font-heading font-semibold italic text-primary">
                  {chunks}
                </em>
              ),
            })}
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {t("heroSub")}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              href="/login"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
              style={{
                boxShadow:
                  "0 14px 34px -10px color-mix(in srgb, var(--primary) 60%, transparent)",
              }}
            >
              {t("ctaPrimary")}
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="#how"
              className="inline-flex h-12 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              {t("ctaSecondary")}
            </Link>
          </div>

          <ul className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
            <li className="flex items-center gap-1.5 text-primary">
              <ShieldCheck className="size-4" />
              {t("chipMeta")}
            </li>
            <li className="flex items-center gap-1.5 text-foreground/80">
              <TerminalSquare className="size-4" />
              {t("chipSelf")}
            </li>
            <li className="flex items-center gap-1.5 text-status-warning">
              <KeyRound className="size-4" />
              {t("chipMit")}
            </li>
          </ul>
        </div>

        <div className="hidden lg:block">
          <div className="animate-float">
            <HeroChatCard />
          </div>
        </div>
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: MessageSquare, key: "f1" },
  { icon: GitBranch, key: "f2" },
  { icon: Radio, key: "f3" },
  { icon: Zap, key: "f4" },
  { icon: Bot, key: "f5" },
  { icon: TerminalSquare, key: "f6" },
] as const;

function Features() {
  const t = useTranslations("Landing");
  return (
    <section id="features" className="scroll-mt-28 py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium tracking-widest text-muted-foreground">
            {t("featuresEyebrow")}
          </p>
          <h2 className="mt-3 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            {t.rich("featuresTitle", {
              accent: (chunks) => (
                <em className="font-heading font-semibold italic text-primary">
                  {chunks}
                </em>
              ),
            })}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            {t("featuresSub")}
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, key }, i) => (
            <div
              key={key}
              className={`p-8 sm:p-9 ${
                i % 3 !== 0 ? "lg:border-l" : ""
              } ${i >= 3 ? "lg:border-t" : ""} ${
                i % 2 === 1 ? "sm:border-l" : ""
              } ${i >= 2 ? "sm:border-t lg:border-t-0" : ""} border-border`}
            >
              <span className="icon-chip size-11">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 text-base font-semibold text-foreground">
                {t(`${key}t`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`${key}d`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = ["s1", "s2", "s3"] as const;

function HowItWorks() {
  const t = useTranslations("Landing");
  return (
    <section id="how" className="scroll-mt-28 border-t border-border py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium tracking-widest text-muted-foreground">
            {t("howEyebrow")}
          </p>
          <h2 className="mt-3 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            {t.rich("howTitle", {
              accent: (chunks) => (
                <em className="font-heading font-semibold italic text-primary">
                  {chunks}
                </em>
              ),
            })}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("howSub")}</p>
        </div>

        <ol className="mt-14 grid gap-5 md:grid-cols-3">
          {STEPS.map((key, i) => (
            <li key={key} className="glass rounded-2xl p-8">
              <span className="inline-flex h-8 items-center rounded-full bg-primary px-3 text-sm font-bold text-primary-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-5 text-lg font-semibold text-foreground">
                {t(`${key}t`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`${key}d`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CtaBand() {
  const t = useTranslations("Landing");
  return (
    <section className="px-6 pb-24">
      <div className="glass-strong mx-auto max-w-4xl rounded-3xl p-10 text-center sm:p-14">
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t.rich("ctaTitle", {
            accent: (chunks) => (
              <em className="font-heading font-semibold italic text-primary">
                {chunks}
              </em>
            ),
          })}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          {t("ctaSub")}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link
            href="/login"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
            style={{
              boxShadow:
                "0 14px 34px -10px color-mix(in srgb, var(--primary) 60%, transparent)",
            }}
          >
            {t("ctaPrimary")}
            <ArrowRight className="size-4" />
          </Link>
          <a
            href="https://github.com/explorearafat/watkit"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            {t("navGitHub")}
          </a>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const t = useTranslations("Landing");
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 sm:flex-row">
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <WatKitLogo />
          <p className="text-xs text-muted-foreground">{t("footerTag")}</p>
        </div>
        <div className="flex items-center gap-6 text-sm text-muted-foreground">
          <Link href="/login" className="hover:text-foreground">
            {t("navCta")}
          </Link>
          <a
            href="https://github.com/explorearafat/watkit"
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground"
          >
            {t("navGitHub")}
          </a>
          <a
            href="https://github.com/explorearafat/watkit/blob/main/LICENSE"
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground"
          >
            {t("footerLicense")}
          </a>
        </div>
      </div>
      <p className="mx-auto mt-8 max-w-6xl px-6 text-xs text-muted-foreground/70">
        {t("footerTrademark")}
      </p>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <GlassNavbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}
