import { prisma } from "@/lib/prisma";
import { isPostLocked } from "@/lib/time-capsule";

export interface CollectionSummary {
  id: string;
  name: string;
  count: number;
  coverUrl: string | null;
  coverMediaType: "IMAGE" | "VIDEO" | null;
}

/**
 * Loads the signed-in user's private Saved collections with item counts and a
 * safe cover thumbnail (never exposes locked Time-Capsule media owned by others).
 */
export async function getUserCollections(
  viewerId: string
): Promise<CollectionSummary[]> {
  const rows = await prisma.collection.findMany({
    where: { userId: viewerId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      _count: {
        select: { bookmarks: true },
      },
      bookmarks: {
        orderBy: [{ createdAt: "desc" }],
        take: 1,
        select: {
          post: {
            select: {
              authorId: true,
              mediaUrl: true,
              mediaType: true,
              unlockAt: true,
            },
          },
        },
      },
    },
  });

  return rows.map((row) => {
    const latestPost = row.bookmarks[0]?.post;
    const hideCover =
      latestPost &&
      latestPost.authorId !== viewerId &&
      isPostLocked(latestPost.unlockAt);

    return {
      id: row.id,
      name: row.name,
      count: row._count.bookmarks,
      coverUrl: !latestPost || hideCover ? null : latestPost.mediaUrl,
      coverMediaType: !latestPost || hideCover ? null : latestPost.mediaType,
    };
  });
}
