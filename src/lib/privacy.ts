import { prisma } from "@/lib/prisma";

/** Prisma `User` where filter returning public accounts plus accounts the viewer owns or follows. */
export function visibleAuthorWhere(viewerId?: string) {
  return {
    OR: [
      { isPrivate: false },
      ...(viewerId
        ? [
            { id: viewerId },
            { followers: { some: { followerId: viewerId } } },
          ]
        : []),
    ],
  };
}

/**
 * Prisma `Post` audience filter ensuring `CLOSE_FRIENDS` posts are never sent
 * to viewers who are not the author or on the author's Close Friends list.
 */
export function visiblePostAudienceWhere(viewerId?: string) {
  return {
    OR: [
      { audience: "PUBLIC" as const },
      ...(viewerId
        ? [
            { authorId: viewerId },
            {
              AND: [
                { audience: "CLOSE_FRIENDS" as const },
                {
                  author: {
                    closeFriendsOwned: { some: { friendId: viewerId } },
                  },
                },
              ],
            },
          ]
        : []),
    ],
  };
}

/**
 * Checks whether `viewerId` is allowed to view content belonging to `targetUserId`
 * (always true for public accounts, the owner, or accepted followers).
 */
export async function canViewUserContent(
  targetUserId: string,
  viewerId?: string
): Promise<boolean> {
  if (viewerId && targetUserId === viewerId) return true;

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      isPrivate: true,
      ...(viewerId
        ? {
            followers: {
              where: { followerId: viewerId },
              select: { followerId: true },
              take: 1,
            },
          }
        : {}),
    },
  });

  if (!target) return false;
  if (!target.isPrivate) return true;
  if (!viewerId) return false;

  const followers = (target as { followers?: { followerId: string }[] }).followers;
  return Boolean(followers && followers.length > 0);
}

/**
 * Full post visibility check combining both profile privacy (`isPrivate`)
 * and audience restrictions (`CLOSE_FRIENDS`).
 */
export async function canViewPost(
  post: { authorId: string; audience?: "PUBLIC" | "CLOSE_FRIENDS" },
  viewerId?: string
): Promise<boolean> {
  if (viewerId && post.authorId === viewerId) return true;

  const allowedProfile = await canViewUserContent(post.authorId, viewerId);
  if (!allowedProfile) return false;

  if (post.audience !== "CLOSE_FRIENDS") return true;
  if (!viewerId) return false;

  const entry = await prisma.closeFriend.findUnique({
    where: {
      ownerId_friendId: {
        ownerId: post.authorId,
        friendId: viewerId,
      },
    },
    select: { ownerId: true },
  });

  return Boolean(entry);
}
