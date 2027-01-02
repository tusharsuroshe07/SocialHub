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
