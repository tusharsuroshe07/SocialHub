import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Next.js 16 request proxy (replaces middleware.ts).
 * Must be exported as an explicit function named `proxy` (or default export).
 * Delegates route protection to Auth.js's `callbacks.authorized`.
 */
export function proxy(request: NextRequest) {
  return (auth as unknown as (req: NextRequest) => Response | Promise<Response>)(
    request
  );
}

// Run auth guard on app routes while skipping Auth.js, health check, SEO files, and static assets.
export const config = {
  matcher: [
    "/((?!api/auth|api/health|robots\\.txt|sitemap\\.xml|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
