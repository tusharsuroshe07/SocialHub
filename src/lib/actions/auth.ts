"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

/** Extracts conflicting column names from a Prisma unique constraint error (P2002). */
function getPrismaUniqueTargets(error: unknown): string[] | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  ) {
    const meta = (error as { meta?: { target?: unknown } }).meta;
    if (Array.isArray(meta?.target)) {
      return meta.target.map(String);
    }
    if (typeof meta?.target === "string") {
      return [meta.target];
    }
    return [];
  }
  return null;
}

/**
 * Registers a new Credentials user:
 * 1. Validates & normalizes input (lowercase email/username) with Zod
 * 2. Checks for duplicate email/username (returning friendly per-field errors)
 * 3. Hashes password with bcrypt (cost 10) and inserts user into PostgreSQL
 * 4. Automatically signs the new user in via Auth.js
 */
export async function registerUser(
  input: unknown
): Promise<ActionResult<{ id: string; signedIn: boolean }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", zodFieldErrors(parsed.error.issues));
  }

  const { name, username, email, password } = parsed.data;

  // Fetch up to 2 rows so we report BOTH email and username conflicts at once if different users own them.
  const existing = await prisma.user.findMany({
    where: {
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        { username: { equals: username, mode: "insensitive" } },
      ],
    },
    select: { email: true, username: true },
    take: 2,
  });

  if (existing.length > 0) {
    const fieldErrors: Record<string, string[]> = {};
    if (existing.some((u) => u.email.toLowerCase() === email)) {
      fieldErrors.email = ["An account with this email already exists."];
    }
    if (existing.some((u) => u.username.toLowerCase() === username)) {
      fieldErrors.username = ["This username is already taken."];
    }
    return fail("An account with these details already exists.", fieldErrors);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  let createdId: string;
  try {
    const created = await prisma.user.create({
      data: {
        name,
        username,
        email,
        passwordHash,
      },
      select: { id: true },
    });
    createdId = created.id;
  } catch (error) {
    // Handle race conditions where another request inserted the same email/username between check and create.
    const targets = getPrismaUniqueTargets(error);
    if (targets !== null) {
      const fieldErrors: Record<string, string[]> = {};
      if (targets.some((t) => t.includes("email"))) {
        fieldErrors.email = ["An account with this email already exists."];
      }
      if (targets.some((t) => t.includes("username"))) {
        fieldErrors.username = ["This username is already taken."];
      }
      return fail("An account with these details already exists.", fieldErrors);
    }
    console.error("registerUser failed:", error);
    return fail("Unable to create account right now. Please try again.");
  }

  let signedIn = false;
  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    signedIn = true;
  } catch (error) {
    console.error("Auto sign-in after registration failed:", error);
  }

  return ok({ id: createdId, signedIn });
}

/** Authenticates an existing user via email and password using Auth.js Credentials. */
export async function loginUser(input: unknown): Promise<ActionResult<null>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", zodFieldErrors(parsed.error.issues));
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
    return ok(null);
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return fail("Invalid email or password.");
      }
      console.error("loginUser AuthError:", error.type, error.message);
      return fail("Unable to sign in right now. Please try again.");
    }
    throw error;
  }
}

/** Ends the current session and redirects back to the login page. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
