"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { ArrowRight, Mail } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { markSessionForRemember } from "@/components/auth/remember-guard";

export function LoginForm({
  inviteToken,
  linkError,
}: {
  /** From `/join/<token>` — after sign-in we route to the invite. */
  inviteToken: string | null;
  /** Set by /auth/callback when an emailed link failed to exchange. */
  linkError: string | null;
}) {
  const t = useTranslations("LoginPage");
  const linkErrorMessage =
    linkError === "link_expired"
      ? t("linkExpired")
      : linkError === "link_invalid"
        ? t("linkInvalid")
        : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const supabase = createClient();

  // Google OAuth goes through the existing Supabase client. It only
  // completes on projects where the Google provider is configured in
  // the dashboard — when it isn't, Supabase returns an error which
  // surfaces below instead of pretending anything happened.
  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError(null);
    const next = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setError(error.message);
      setGoogleLoading(false);
    }
    // On success the browser is redirected by Supabase; no further
    // handling is needed here.
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    // "Remember me" gets real behaviour through RememberGuard: an
    // unchecked sign-in drops the local session the next time the
    // browser is opened fresh (sessionStorage marker gone). See
    // src/components/auth/remember-guard.tsx.
    markSessionForRemember(remember);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Full-page navigation (not router.push) so the browser issues a
    // fresh top-level request that carries the just-written Supabase
    // auth cookies to the middleware gating /dashboard. A soft
    // client-side navigation can reach the protected route before the
    // server observes the new session, so the middleware bounces it
    // back to /login — which looks like the page "just refreshing"
    // instead of signing in (issue #365). Mirrors the deliberate full
    // reload the invite-accept flow already uses in join/[token].
    const destination = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    window.location.href = destination;
  };

  return (
    <AuthShell>
      <h1 className="font-heading text-5xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
        {inviteToken ? t('titleAccept') : t('titleWelcome')}
      </h1>
      <p className="mt-4 font-heading text-lg text-muted-foreground">
        {inviteToken ? t('descAccept') : t('descWelcome')}
      </p>

      <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-lg shadow-black/5">
      <form onSubmit={handleLogin} className="flex flex-col gap-5">
        {linkErrorMessage && !error && (
          <div className="rounded-lg border border-status-warning/30 bg-status-warning/10 px-4 py-3 text-sm text-status-warning">
            {linkErrorMessage}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-muted-foreground">
            {t('emailLabel')}
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder={t('emailPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11 rounded-xl border-input bg-background pl-10 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/20"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-muted-foreground">
            {t('passwordLabel')}
          </Label>
          <PasswordInput
            id="password"
            placeholder={t('passwordPlaceholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {/* Below the input so Tab goes email -> password -> row. */}
          <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
              <Checkbox
                checked={remember}
                onCheckedChange={(v) => setRemember(v === true)}
                aria-label={t('rememberMe')}
              />
              {t('rememberMe')}
            </label>
            <Link
              href="/forgot-password"
              className="text-sm text-primary hover:text-primary/80"
            >
              {t('forgotPassword')}
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="mt-1 h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
        >
          {loading ? t('signingIn') : (
            <>
              {t('signIn')}
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>

        {/* or — divider */}
        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">{t('or')}</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        {/* Google — real Supabase OAuth; errors surface inline when
            the provider isn't configured for this project. */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={googleLoading}
          className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-input bg-background text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 18 18" className="size-4.5">
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.32A9 9 0 0 0 9 18Z" />
            <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3.01-2.32Z" />
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.32C4.68 5.16 6.66 3.58 9 3.58Z" />
          </svg>
          {t('continueGoogle')}
        </button>
      </form>
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t('noAccount')}{" "}
        <Link
          href={
            inviteToken
              ? `/signup?invite=${encodeURIComponent(inviteToken)}`
              : "/signup"
          }
          className="font-medium text-primary hover:text-primary/80"
        >
          {t('createAccount')}
        </Link>
      </p>
    </AuthShell>
  );
}
