import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

// Server page — invite token and email-link errors arrive as props,
// so the client form renders without useSearchParams suspension.
export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[]; error?: string | string[] }>;
}) {
  const sp = await searchParams;
  const invite = typeof sp.invite === "string" ? sp.invite : null;
  const linkError = typeof sp.error === "string" ? sp.error : null;
  return <LoginForm inviteToken={invite} linkError={linkError} />;
}
