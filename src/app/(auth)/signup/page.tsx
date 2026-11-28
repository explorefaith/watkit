import type { Metadata } from "next";
import { SignupWizard } from "@/components/auth/signup-wizard";

// Server page — reads the invite token from the search params so the
// wizard never needs useSearchParams/Suspense (which rendered a blank
// flash while suspended). Dynamic rendering is fine for an auth page.
export const metadata: Metadata = {
  title: "Create account",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[] }>;
}) {
  const sp = await searchParams;
  const invite = typeof sp.invite === "string" ? sp.invite : null;
  return <SignupWizard inviteToken={invite} />;
}
