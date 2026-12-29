import { LoginForm } from "@/components/auth/LoginForm";
import { getEnabledOAuthProviders } from "@/lib/auth-providers";

interface LoginPageProps {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}

/** Allows only local relative callback paths to prevent open-redirect attacks. */
function getSafeCallbackUrl(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  if (raw === "/login" || raw === "/register") {
    return "/";
  }
  return raw;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const oauthProviders = getEnabledOAuthProviders();
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl);

  return (
    <LoginForm
      oauthProviders={oauthProviders}
      oauthError={params.error}
      callbackUrl={callbackUrl}
    />
  );
}
