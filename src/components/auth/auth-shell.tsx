"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { WatKitLogo } from "@/components/brand/logo";
import { ModeToggle } from "@/components/layout/mode-toggle";
import { AuthInboxPreview } from "@/components/auth/auth-inbox-preview";

// The auth pages' shared shell — the "door" of the product.
//
// Left: logo + wordmark, a light/dark toggle, and the page's form.
// Right: a soft pine-tinted ground carrying a working miniature of
// the WatKit inbox (AuthInboxPreview — conversations switch, search
// filters, the composer sends demo messages), a social-proof cluster,
// and the serif tagline.
//
// Everything is painted from the live theme tokens, so both halves
// follow light/dark and the accent picker. On mobile the halves
// stack: form first, inbox preview beneath it.

function AvatarCluster() {
  const people = [
    { initial: "A", cls: "bg-[#c98a5b] text-white" },
    { initial: "N", cls: "bg-[#8a6d3b] text-white" },
    { initial: "R", cls: "bg-[#5b7fc9] text-white" },
    { initial: "M", cls: "bg-[#5bb98a] text-white" },
  ];
  return (
    <span className="flex items-center">
      {people.map((p, i) => (
        <span
          key={p.initial}
          className={`flex size-9 items-center justify-center rounded-full border-2 border-card text-xs font-semibold ring-1 ring-black/5 ${p.cls} ${
            i > 0 ? "-ml-2.5" : ""
          }`}
        >
          {p.initial}
        </span>
      ))}
    </span>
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

      {/* Brand half — the product's own world, on tinted ground.
          Below lg it stacks under the form as a closing panel. */}
      <div className="relative flex flex-col items-center justify-center gap-7 overflow-hidden border-t border-border px-6 py-14 lg:min-h-screen lg:border-l lg:border-t-0 lg:p-12">
        {/* Tinted ground + one soft curve — painted from the live accent. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--primary) 10%, var(--background)) 0%, color-mix(in srgb, var(--primary) 5%, var(--background)) 55%, color-mix(in srgb, var(--primary) 16%, var(--background)) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 -left-24 size-[420px] rounded-full"
          style={{
            background:
              "radial-gradient(closest-side, var(--primary-soft-2), transparent)",
          }}
        />

        <div className="relative w-full max-w-lg">
          <AuthInboxPreview />
        </div>

        <div className="relative flex items-center gap-3">
          <AvatarCluster />
          <span className="glass rounded-full px-3.5 py-1.5 text-xs font-medium text-foreground">
            {t("usersPill")}
          </span>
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
