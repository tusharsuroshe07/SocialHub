import { LoginForm } from "@/components/auth/LoginForm";
import { getEnabledOAuthProviders } from "@/lib/auth-providers";

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const oauthProviders = getEnabledOAuthProviders();

  return <LoginForm oauthProviders={oauthProviders} oauthError={params.error} />;
}
