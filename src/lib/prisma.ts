import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Cache the Prisma client on globalThis so Next.js hot reloads in development
// reuse one instance instead of opening a new connection pool on every edit.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Strips accidental surrounding quotes from env vars (e.g. `docker run --env-file .env`
 * preserves literal double quotes unlike dotenv/Next.js).
 */
function stripWrappingQuotes(value: string): string {
  return value.trim().replace(/^(['"])(.*)\1$/, "$2");
}

/**
 * Creates a Prisma 7 client wired to Neon's pooled DATABASE_URL via @prisma/adapter-pg.
 * Migrations use DIRECT_URL in prisma.config.ts, while runtime queries use this pooler.
 */
function createPrismaClient() {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_URL is not set in environment variables.");
  }

  const connectionString = stripWrappingQuotes(rawUrl);
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
