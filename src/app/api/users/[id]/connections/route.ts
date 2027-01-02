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

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      isPrivate: true,
      followers: {
        where: { followerId: session.user.id },
        select: { followerId: true },
        take: 1,
      },
    },
  });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  // Block non-followers from browsing a private account's followers/following lists.
  if (
    target.isPrivate &&
    target.id !== session.user.id &&
    target.followers.length === 0
  ) {
    return NextResponse.json(
      { error: "This account is private." },
      { status: 403 }
    );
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
