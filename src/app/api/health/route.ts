import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Public health-check endpoint for browsers, Docker healthchecks, and uptime monitors.
 * Runs a lightweight `SELECT 1` against Neon PostgreSQL without exposing any secrets.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      status: "healthy",
      service: "social-hub",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("GET /api/health database check failed:", error);
    return NextResponse.json(
      {
        ok: false,
        status: "unhealthy",
        service: "social-hub",
        database: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
