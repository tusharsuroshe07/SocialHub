import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getExploreGrid,
  getFollowingFeed,
  getSavedGridPosts,
  getTagGridPosts,
  getUserGridPosts,
} from "@/lib/queries/posts";

/**
 * GET /api/posts?scope=following|explore|user|saved|tag&userId=...&tag=...&cursor=...&limit=...
 * Protected endpoint powering "Load more" cursor pagination on feeds and grids.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const scope = searchParams.get("scope") ?? "following";
  const cursor = searchParams.get("cursor");
  const rawLimit = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.floor(rawLimit) : undefined;

  if (scope === "explore") {
    const page = await getExploreGrid({ viewerId: session.user.id, cursor, limit });
    return NextResponse.json(page);
  }

  if (scope === "tag") {
    const tag = searchParams.get("tag") ?? "";
    if (!tag.trim()) {
      return NextResponse.json(
        { error: "tag is required for scope=tag." },
        { status: 400 }
      );
    }
    const page = await getTagGridPosts({
      tag,
      viewerId: session.user.id,
      cursor,
      limit,
    });
    return NextResponse.json(page);
  }

  if (scope === "saved") {
    // Always scope saved posts to the signed-in user regardless of query params.
    const collectionId = searchParams.get("collectionId");
    const page = await getSavedGridPosts({
      profileUserId: session.user.id,
      viewerId: session.user.id,
      collectionId,
      cursor,
      limit,
    });
    return NextResponse.json(page);
  }

  if (scope === "user") {
    const userId = searchParams.get("userId");
    if (!userId) {
      return NextResponse.json(
        { error: "userId is required for scope=user." },
        { status: 400 }
      );
    }
    const page = await getUserGridPosts({
      profileUserId: userId,
      viewerId: session.user.id,
      cursor,
      limit,
    });
    return NextResponse.json(page);
  }

  const page = await getFollowingFeed({
    viewerId: session.user.id,
    cursor,
    limit,
  });
  return NextResponse.json(page);
}
