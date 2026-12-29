"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import styles from "@/components/auth/starfield-login.module.css";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginUser } from "@/lib/actions/auth";
import type { EnabledOAuthProviders } from "@/lib/auth-providers";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

interface LoginFormProps {
  oauthProviders: EnabledOAuthProviders;
  oauthError?: string;
  callbackUrl?: string;
}

export function LoginForm({
  oauthProviders,
  oauthError,
  callbackUrl = "/",
}: LoginFormProps) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(
    oauthError === "OAuthAccountNotLinked"
      ? "An account already exists with this email using a different sign-in method."
      : oauthError === "SessionExpired"
        ? "Your session is no longer valid. Please sign in again."
        : oauthError
          ? "Could not sign in. Please try again."
          : null
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    const result = await loginUser(values);

    if (!result.ok) {
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          if (field === "email" || field === "password") {
            setError(field, { message: messages[0] });
          }
        }
      }
      setFormError(result.error);
      return;
    }

    toast.success("Welcome back!");
    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="pb-4 text-center">
        <CardTitle className="text-lg">Sign in to Social Hub</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="user@gmail.example"
              className={styles.inputFade}
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              className={styles.inputFade}
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            ) : null}
          </div>

          {formError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}

          <Button
            type="submit"
            className={`w-full ${styles.submitShine}`}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing in..." : "Log in"}
          </Button>
        </form>

        <OAuthButtons providers={oauthProviders} callbackUrl={callbackUrl} />
      </CardContent>
      <CardFooter className="justify-center border-t border-border pt-4 text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="ml-1 font-semibold text-foreground hover:underline">
          Sign up
        </Link>
      </CardFooter>
    </Card>
  );
}
