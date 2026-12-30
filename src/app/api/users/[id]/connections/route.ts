import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getUserConnections,
  type ConnectionType,
} from "@/lib/queries/users";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/users/[id]/connections?type=followers|following&cursor=...&limit=20
 * Protected endpoint powering the Followers / Following modal on `/u/[username]`.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const rawType = request.nextUrl.searchParams.get("type");
  if (rawType !== "followers" && rawType !== "following") {
    return NextResponse.json(
      { error: "Query parameter 'type' must be 'followers' or 'following'." },
      { status: 400 }
    );
  }

  const targetExists = await prisma.user.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!targetExists) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const cursor = request.nextUrl.searchParams.get("cursor");
  const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.floor(rawLimit), 1), 30)
    : 20;

  const page = await getUserConnections({
    userId: id,
    type: rawType as ConnectionType,
    viewerId: session.user.id,
    cursor,
    limit,
  });

  return NextResponse.json(page);
}
