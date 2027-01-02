import { prisma } from "@/lib/prisma";

// Note: None of these queries select `passwordHash` or `email`, keeping private
// account fields strictly off public pages and API responses.

export interface PublicUserCard {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  isPrivate?: boolean;
  isFollowing: boolean;
  isRequested?: boolean;
  isSelf: boolean;
}

export interface ProfileSummary {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  isPrivate: boolean;
  createdAt: Date;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isRequested: boolean;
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
      isPrivate: true,
      createdAt: true,
      _count: {
        select: {
          posts: true,
          followers: true,
          following: true,
        },
      },
      // Filter followers & pending requests to the current viewer in one query.
      followers: {
        where: { followerId: viewerId },
        select: { followerId: true },
        take: 1,
      },
      followRequestsReceived: {
        where: { fromId: viewerId, status: "PENDING" },
        select: { id: true },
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
    isPrivate: user.isPrivate,
    createdAt: user.createdAt,
    postsCount: user._count.posts,
    followersCount: user._count.followers,
    followingCount: user._count.following,
    isFollowing: user.followers.length > 0,
    isRequested: user.followRequestsReceived.length > 0,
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
      isPrivate: true,
      followRequestsReceived: {
        where: { fromId: viewerId, status: "PENDING" },
        select: { id: true },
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
    isPrivate: u.isPrivate,
    isFollowing: false,
    isRequested: u.followRequestsReceived.length > 0,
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
      isPrivate: true,
      followers: {
        where: { followerId: viewerId },
        select: { followerId: true },
        take: 1,
      },
      followRequestsReceived: {
        where: { fromId: viewerId, status: "PENDING" },
        select: { id: true },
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
    isPrivate: u.isPrivate,
    isFollowing: u.followers.length > 0,
    isRequested: u.followRequestsReceived.length > 0,
    isSelf: u.id === viewerId,
  }));
}

export type ConnectionType = "followers" | "following";

export interface ConnectionPage {
  items: PublicUserCard[];
  nextCursor: string | null;
}

function encodeConnectionCursor(createdAt: Date, userId: string): string {
  return `${createdAt.toISOString()}__${userId}`;
}

function decodeConnectionCursor(
  cursor?: string | null
): { createdAt: Date; userId: string } | null {
  if (!cursor) return null;
  const sep = cursor.indexOf("__");
  if (sep === -1) return null;
  const iso = cursor.slice(0, sep);
  const userId = cursor.slice(sep + 2);
  const createdAt = new Date(iso);
  if (!userId || Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, userId };
}

/**
 * Loads a cursor-paginated list of a user's followers or following accounts.
 * Uses composite `(createdAt DESC, userId DESC)` ordering so new follows never
 * cause skipped or duplicate rows while paging through the modal.
 * Never selects `passwordHash` or `email`.
 */
export async function getUserConnections(params: {
  userId: string;
  type: ConnectionType;
  viewerId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<ConnectionPage> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 20), 1), 30);
  const decoded = decodeConnectionCursor(params.cursor);

  const userSelect = {
    id: true,
    username: true,
    name: true,
    image: true,
    bio: true,
    followers: {
      where: { followerId: params.viewerId },
      select: { followerId: true },
      take: 1,
    },
  } as const;

  if (params.type === "followers") {
    const rows = await prisma.follow.findMany({
      where: {
        followingId: params.userId,
        ...(decoded
          ? {
              OR: [
                { createdAt: { lt: decoded.createdAt } },
                {
                  createdAt: decoded.createdAt,
                  followerId: { lt: decoded.userId },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { followerId: "desc" }],
      take: limit + 1,
      select: {
        createdAt: true,
        followerId: true,
        follower: { select: userSelect },
      },
    });

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const last = pageRows[pageRows.length - 1];

    return {
      items: pageRows.map((row) => ({
        id: row.follower.id,
        username: row.follower.username,
        name: row.follower.name,
        image: row.follower.image,
        bio: row.follower.bio,
        isFollowing: row.follower.followers.length > 0,
        isSelf: row.follower.id === params.viewerId,
      })),
      nextCursor:
        hasMore && last
          ? encodeConnectionCursor(last.createdAt, last.followerId)
          : null,
    };
  }

  const rows = await prisma.follow.findMany({
    where: {
      followerId: params.userId,
      ...(decoded
        ? {
            OR: [
              { createdAt: { lt: decoded.createdAt } },
              {
                createdAt: decoded.createdAt,
                followingId: { lt: decoded.userId },
              },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }, { followingId: "desc" }],
    take: limit + 1,
    select: {
      createdAt: true,
      followingId: true,
      following: { select: userSelect },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const last = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => ({
      id: row.following.id,
      username: row.following.username,
      name: row.following.name,
      image: row.following.image,
      bio: row.following.bio,
      isFollowing: row.following.followers.length > 0,
      isSelf: row.following.id === params.viewerId,
    })),
    nextCursor:
      hasMore && last
        ? encodeConnectionCursor(last.createdAt, last.followingId)
        : null,
  };
}
