"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { WatKitLogo, WatKitMark } from "@/components/brand/logo";
import { ModeToggle } from "@/components/layout/mode-toggle";
import { AuthInboxPreview } from "@/components/auth/auth-inbox-preview";

// The auth pages' shared shell — the "door" of the product.
//
// Left: logo + wordmark, a light/dark toggle, and the page's form.
// Right: a layered pine-tinted atmosphere (aurora washes, film grain,
// vignette) carrying a working miniature of the WatKit inbox
// (AuthInboxPreview — conversations switch, search filters, the
// composer sends demo messages) with a soft glow behind it, a
// glass social-proof card, and the serif tagline.
//
// Everything is painted from the live theme tokens, so both halves
// follow light/dark and the accent picker. On mobile the halves
// stack: form first, inbox preview beneath it.

function AvatarCluster({ size = "size-10" }: { size?: string }) {
  const people = [
    { initial: "A", cls: "bg-[#c98a5b] text-white" },
    { initial: "N", cls: "bg-[#8a6d3b] text-white" },
    { initial: "R", cls: "bg-[#5b7fc9] text-white" },
    { initial: "M", cls: "bg-[#5bb98a] text-white" },
  ];
  return (
    <span className="flex shrink-0 items-center">
      {people.map((p, i) => (
        <span
          key={p.initial}
          className={`flex ${size} items-center justify-center rounded-full border-2 border-card text-sm font-semibold ring-1 ring-black/5 ${p.cls} ${
            i > 0 ? "-ml-3" : ""
          }`}
        >
          {p.initial}
        </span>
      ))}
    </span>
  );
}

// Reusable background layers for the brand half — three aurora
// washes, a film-grain pass and a soft vignette. All aria-hidden,
// all painted from theme tokens so dark mode stays calm.
function AtmosphereLayers() {
  const GRAIN =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
  return (
    <>
      {/* Tinted ground */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in srgb, var(--primary) 10%, var(--background)) 0%, color-mix(in srgb, var(--primary) 5%, var(--background)) 55%, color-mix(in srgb, var(--primary) 16%, var(--background)) 100%)",
        }}
      />
      {/* Aurora washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-44 -top-44 size-[560px] rounded-full opacity-90"
        style={{
          background:
            "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
          filter: "blur(18px)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-56 -left-28 size-[460px] rounded-full opacity-80"
        style={{
          background:
            "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
          filter: "blur(22px)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] h-[380px] w-[780px] -translate-x-1/2 -rotate-12 rounded-full opacity-70"
        style={{
          background:
            "radial-gradient(closest-side, var(--primary-soft), transparent)",
          filter: "blur(30px)",
        }}
      />
      {/* Film grain — the texture that keeps big gradients from looking flat */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{ backgroundImage: GRAIN, backgroundSize: "180px 180px" }}
      />
      {/* Vignette — pulls the eye to the centre */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(115% 115% at 50% 46%, transparent 62%, color-mix(in srgb, var(--primary) 12%, transparent) 100%)",
        }}
      />
    </>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  const t = useTranslations("AuthShell");
  return (
    <div className="relative min-h-screen overflow-hidden bg-background lg:grid lg:grid-cols-[1fr_1.1fr]">
      {/* Form half */}
      <div className="relative flex min-h-screen flex-col px-6 py-8 sm:px-10 lg:min-h-0 lg:px-14">
        {/* One restrained decoration — soft pine wash in the corner. */}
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

        <div className="relative flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>

      {/* Brand half — the product's own world, on layered atmosphere.
          Below lg it stacks under the form as a closing panel. */}
      <div className="relative flex flex-col items-center justify-center gap-6 overflow-hidden border-t border-border px-6 py-14 lg:min-h-screen lg:border-l lg:border-t-0 lg:p-12">
        <AtmosphereLayers />

        {/* Inbox card with a soft glow behind it — the hero of the panel. */}
        <div className="relative w-full max-w-lg">
          <div
            aria-hidden="true"
            className="absolute -inset-5 rounded-[28px] opacity-80"
            style={{
              background:
                "radial-gradient(62% 62% at 50% 42%, var(--primary-soft-2), transparent)",
              filter: "blur(16px)",
            }}
          />
          <div className="relative">
            <AuthInboxPreview />
          </div>
        </div>

        {/* Social proof — a proper glass card, weighted like the inbox. */}
        <div className="glass relative w-full max-w-lg rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <AvatarCluster />
            <div className="min-w-0 flex-1">
              <div
                aria-hidden="true"
                className="flex items-center gap-1"
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className="size-4 fill-status-warning text-status-warning"
                  />
                ))}
              </div>
              <p className="mt-1 text-lg font-semibold leading-tight text-foreground">
                {t("usersPill")}
              </p>
            </div>
            <WatKitMark size={34} className="shrink-0 opacity-90" />
          </div>
        </div>

        <div className="relative flex flex-col items-center gap-4">
          <p className="max-w-sm text-center font-heading text-xl text-balance text-foreground">
            {t("brandTagline")}
          </p>
          <span aria-hidden="true" className="flex w-24 items-center gap-1.5">
            <span className="h-px flex-1 bg-border" />
            <span className="size-1.5 rounded-full bg-primary" />
            <span className="h-px flex-1 bg-border" />
          </span>
        </div>
      </div>
    </div>
  );
}
