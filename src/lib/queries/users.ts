import { prisma } from "@/lib/prisma";

// Note: None of these queries select `passwordHash` or `email`, keeping private
// account fields strictly off public pages and API responses.

export interface PublicUserCard {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  isFollowing: boolean;
  isSelf: boolean;
}

export interface ProfileSummary {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  createdAt: Date;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isOwner: boolean;
}

/**
 * Loads a profile header with aggregate counts (posts, followers, following)
 * and whether the current viewer follows this account.
 */
export async function getProfileByUsername(
  username: string,
  viewerId: string
): Promise<ProfileSummary | null> {
  const normalized = username.trim().toLowerCase();
  if (!normalized) return null;

  const user = await prisma.user.findUnique({
    where: { username: normalized },
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
      bio: true,
      createdAt: true,
      _count: {
        select: {
          posts: true,
          followers: true,
          following: true,
        },
      },
      // Filter followers to the current viewer to compute `isFollowing` in one query.
      followers: {
        where: { followerId: viewerId },
        select: { followerId: true },
        take: 1,
      },
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    username: user.username,
    name: user.name,
    image: user.image,
    bio: user.bio,
    createdAt: user.createdAt,
    postsCount: user._count.posts,
    followersCount: user._count.followers,
    followingCount: user._count.following,
    isFollowing: user.followers.length > 0,
    isOwner: user.id === viewerId,
  };
}

/** Returns accounts the viewer does not follow yet, ordered by follower count. */
export async function getSuggestedUsers(
  viewerId: string,
  limit = 5
): Promise<PublicUserCard[]> {
  const users = await prisma.user.findMany({
    where: {
      id: { not: viewerId },
      followers: {
        none: { followerId: viewerId },
      },
    },
    orderBy: [{ followers: { _count: "desc" } }, { createdAt: "desc" }],
    take: Math.min(Math.max(limit, 1), 10),
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
      bio: true,
    },
  });

  return users.map((u) => ({
    ...u,
    isFollowing: false,
    isSelf: false,
  }));
}

/** Case-insensitive search across usernames and display names (capped at 20 results). */
export async function searchUsers(
  query: string,
  viewerId: string,
  limit = 20
): Promise<PublicUserCard[]> {
  const q = query.trim();
  if (!q) return [];

  const users = await prisma.user.findMany({
    where: {
      OR: [
        { username: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
      ],
    },
    orderBy: [{ followers: { _count: "desc" } }, { username: "asc" }],
    take: Math.min(Math.max(limit, 1), 20),
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
      bio: true,
      followers: {
        where: { followerId: viewerId },
        select: { followerId: true },
        take: 1,
      },
    },
  });

  return users.map((u) => ({
    id: u.id,
    username: u.username,
    name: u.name,
    image: u.image,
    bio: u.bio,
    isFollowing: u.followers.length > 0,
    isSelf: u.id === viewerId,
  }));
}
