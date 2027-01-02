import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserCollections } from "@/lib/queries/collections";

/**
 * GET /api/collections?postId=...
 * Protected endpoint returning the signed-in user's private Saved collections
 * and (when `postId` is provided) whether/where that post is currently saved.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const postId = request.nextUrl.searchParams.get("postId");

  const [collections, bookmark] = await Promise.all([
    getUserCollections(session.user.id),
    postId
      ? prisma.bookmark.findUnique({
          where: {
            userId_postId: {
              userId: session.user.id,
              postId,
            },
          },
          select: { collectionId: true },
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    collections,
    bookmarked: Boolean(bookmark),
    currentCollectionId: bookmark?.collectionId ?? null,
  });
}
