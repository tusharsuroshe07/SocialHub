"use client";

import * as React from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import type { EnabledOAuthProviders } from "@/lib/auth-providers";

interface OAuthButtonsProps {
  providers: EnabledOAuthProviders;
  callbackUrl?: string;
}

export function OAuthButtons({ providers, callbackUrl = "/" }: OAuthButtonsProps) {
  const [loading, setLoading] = React.useState<"google" | "github" | null>(null);

  if (!providers.google && !providers.github) {
    return null;
  }

  async function handleOAuth(provider: "google" | "github") {
    setLoading(provider);
    await signIn(provider, { callbackUrl });
  }

  return (
    <div className="space-y-3">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 text-xs font-medium uppercase text-muted-foreground">
          or
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

      <div className="grid gap-2">
        {providers.google ? (
          <Button
            type="button"
            variant="outline"
            disabled={loading !== null}
            onClick={() => handleOAuth("google")}
            className="w-full"
          >
            {loading === "google" ? "Connecting..." : "Continue with Google"}
          </Button>
        ) : null}
        {providers.github ? (
          <Button
            type="button"
            variant="outline"
            disabled={loading !== null}
            onClick={() => handleOAuth("github")}
            className="w-full"
          >
            {loading === "github" ? "Connecting..." : "Continue with GitHub"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
