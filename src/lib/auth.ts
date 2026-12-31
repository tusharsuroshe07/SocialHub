import crypto from "node:crypto";
import { cache } from "react";
import bcrypt from "bcryptjs";
import NextAuth, { type NextAuthConfig } from "next-auth";
import type { Adapter, AdapterUser } from "next-auth/adapters";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { redirect } from "next/navigation";
import { authConfig } from "@/lib/auth.config";
import { getEnabledOAuthProviders } from "@/lib/auth-providers";
import { prisma } from "@/lib/prisma";
import { buildUniqueUsernameCandidate } from "@/lib/username";
import { loginSchema } from "@/lib/validations/auth";

/**
 * Generates a collision-free `@username` for first-time OAuth users by checking
 * PostgreSQL and appending a short random numeric suffix if the base is taken.
 */
async function generateAvailableUsername(seed: string): Promise<string> {
  const base = buildUniqueUsernameCandidate(seed);
  const existingBase = await prisma.user.findUnique({
    where: { username: base },
    select: { id: true },
  });
  if (!existingBase) return base;

  for (let i = 0; i < 6; i++) {
    const suffix = crypto.randomInt(100, 9999).toString();
    const candidate = buildUniqueUsernameCandidate(seed, suffix);
    const exists = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  return buildUniqueUsernameCandidate("user", crypto.randomBytes(3).toString("hex"));
}

/**
 * Wraps Auth.js's PrismaAdapter so every OAuth signup receives a required unique
 * `username` at insert time (since Google/GitHub don't provide a Social Hub handle).
 */
function createSocialHubAdapter(): Adapter {
  const baseAdapter = PrismaAdapter(
    prisma as unknown as Parameters<typeof PrismaAdapter>[0]
  );

  return {
    ...baseAdapter,
    async createUser(data) {
      const seed = data.email || data.name || "user";
      const username = await generateAvailableUsername(seed);
      const user = await prisma.user.create({
        data: {
          email: data.email.toLowerCase(),
          emailVerified: data.emailVerified ?? null,
          name: data.name ?? null,
          image: data.image ?? null,
          username,
        },
      });
      return {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
        name: user.name,
        image: user.image,
        username: user.username,
      } as AdapterUser;
    },
  };
}

const enabled = getEnabledOAuthProviders();

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    /** Validates email/password against the bcrypt hash stored in PostgreSQL. */
    async authorize(credentials) {
      const parsed = loginSchema.safeParse(credentials);
      if (!parsed.success) return null;

      const user = await prisma.user.findUnique({
        where: { email: parsed.data.email },
        select: {
          id: true,
          email: true,
          name: true,
          username: true,
          image: true,
          passwordHash: true,
        },
      });

      if (!user || !user.passwordHash) return null;

      const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!valid) return null;

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        image: user.image,
      };
    },
  }),
];

// OAuth providers are enabled only when their client ID/secret exist in .env.
if (enabled.google) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      // Keep default OAuthAccountNotLinked safety: never auto-link unverified emails.
    })
  );
}

if (enabled.github) {
  providers.push(
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
      // Keep default OAuthAccountNotLinked safety: never auto-link unverified emails.
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: createSocialHubAdapter(),
  providers,
});

export interface AuthenticatedUser {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
}

/**
 * Server-side auth guard for Server Components and Server Actions.
 * Wrapped in React `cache()` so multiple calls within a single request
 * (e.g., `AppLayout` + `HomePage`) share one `auth()` and Neon user lookup.
 * Still re-reads PostgreSQL on every new request so profile edits take effect immediately.
 */
export const requireUser = cache(async (): Promise<AuthenticatedUser> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
    },
  });

  if (!user) {
    redirect("/login?error=SessionExpired");
  }

  return user;
});
