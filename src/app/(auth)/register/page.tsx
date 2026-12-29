import { RegisterForm } from "@/components/auth/RegisterForm";
import { getEnabledOAuthProviders } from "@/lib/auth-providers";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const oauthProviders = getEnabledOAuthProviders();

  return <RegisterForm oauthProviders={oauthProviders} />;
}
