import type { NextAuthConfig } from "next-auth";

const PUBLIC_AUTH_PATHS = new Set(["/login", "/register"]);

/**
 * Resolves the browser-facing origin from forwarded/host headers so redirects
 * inside Docker (`HOSTNAME=0.0.0.0`) never leak `http://0.0.0.0:3000`.
 */
function getPublicOrigin(request: Request): string {
  const envUrl = process.env.AUTH_URL?.trim().replace(/^(['"])(.*)\1$/, "$2");
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // Fall back to request headers below.
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${host}`;
  }

  return new URL(request.url).origin;
}

const rawSecret = process.env.AUTH_SECRET?.trim().replace(/^(['"])(.*)\1$/, "$2");

/**
 * Shared Auth.js config kept free of Prisma/Node-only imports so `src/proxy.ts`
 * can enforce route protection cleanly without pulling in the database client.
 */
export const authConfig = {
  secret: rawSecret || undefined,
  // Trust host header for Docker containers and reverse-proxy deployments (e.g. Vercel).
  trustHost: true,
  // JWT strategy is required for the Credentials provider in Auth.js v5.
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    /**
     * Runs on every matched request via `proxy.ts`:
     * - Redirects already signed-in users away from /login and /register to /
     * - Blocks unauthenticated access to all other app routes using the public host
     */
    authorized({ auth, request }) {
      const { nextUrl } = request;
      const isLoggedIn = Boolean(auth?.user);
      const isAuthPage = PUBLIC_AUTH_PATHS.has(nextUrl.pathname);
      const origin = getPublicOrigin(request);

      if (isAuthPage) {
        // Allow `/login?error=SessionExpired` even with a stale JWT cookie so
        // `requireUser()` can break out of redirect loops if a DB user row was deleted.
        const isSessionExpired =
          nextUrl.pathname === "/login" &&
          nextUrl.searchParams.get("error") === "SessionExpired";

        if (isLoggedIn && !isSessionExpired) {
          return Response.redirect(new URL("/", origin));
        }
        return true;
      }

      if (!isLoggedIn) {
        const loginUrl = new URL("/login", origin);
        const target = `${nextUrl.pathname}${nextUrl.search}`;
        if (target && target !== "/") {
          loginUrl.searchParams.set("callbackUrl", target);
        }
        return Response.redirect(loginUrl);
      }

      return true;
    },
    /** Copies custom fields (`id`, `username`) from user -> JWT token on sign-in. */
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
      }
      if (trigger === "update" && session?.user) {
        if (typeof session.user.username === "string") {
          token.username = session.user.username;
        }
        if (typeof session.user.name === "string") {
          token.name = session.user.name;
        }
        if (typeof session.user.image === "string" || session.user.image === null) {
          token.picture = session.user.image;
        }
      }
      return token;
    },
    /** Exposes `id` and `username` from the JWT token on `session.user`. */
    session({ session, token }) {
      if (session.user) {
        session.user.id = typeof token.id === "string" ? token.id : "";
        session.user.username =
          typeof token.username === "string" ? token.username : "";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
