import { prisma } from "@/lib/prisma";

export interface CloseFriendCandidate {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  isCloseFriend: boolean;
}

/**
 * Loads the signed-in user's Close Friends list plus people they follow / who follow
 * them so they can toggle membership in one click on `/settings/close-friends`.
 * Never selects `email` or `passwordHash`.
 */
export async function getCloseFriendsCandidates(
  ownerId: string
): Promise<CloseFriendCandidate[]> {
  const [closeFriends, users] = await Promise.all([
    prisma.closeFriend.findMany({
      where: { ownerId },
      select: { friendId: true },
    }),
    prisma.user.findMany({
      where: {
        id: { not: ownerId },
        OR: [
          { closeFriendsOf: { some: { ownerId } } },
          { followers: { some: { followerId: ownerId } } },
          { following: { some: { followingId: ownerId } } },
        ],
      },
      orderBy: [{ username: "asc" }],
      take: 100,
      select: {
        id: true,
        username: true,
        name: true,
        image: true,
      },
    }),
  ]);

  const closeSet = new Set(closeFriends.map((row) => row.friendId));
  return users
    .map((user) => ({
      ...user,
      isCloseFriend: closeSet.has(user.id),
    }))
    .sort((a, b) => Number(b.isCloseFriend) - Number(a.isCloseFriend));
}
