import { prisma } from "@/lib/prisma";

// None of these queries select `passwordHash` or `email` so private account
// fields are never serialized into feeds, grids, or API responses.

export interface PostAuthorDTO {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
}

export interface PostFeedItem {
  id: string;
  caption: string | null;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  createdAt: string;
  author: PostAuthorDTO;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
  isOwner: boolean;
}

export interface PostGridTile {
  id: string;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  caption: string | null;
  likeCount: number;
  commentCount: number;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
}

/** Encodes a stable `(createdAt, id)` keyset cursor for live feeds. */
function encodeCursor(createdAt: Date, id: string): string {
  return `${createdAt.toISOString()}__${id}`;
}

/** Parses a cursor string back into `{ createdAt, id }`, returning null if invalid. */
function decodeCursor(cursor?: string | null): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  const separatorIndex = cursor.indexOf("__");
  if (separatorIndex === -1) return null;

  const iso = cursor.slice(0, separatorIndex);
  const id = cursor.slice(separatorIndex + 2);
  const createdAt = new Date(iso);
  if (!id || Number.isNaN(createdAt.getTime())) return null;

  return { createdAt, id };
}

/**
 * Builds a Prisma `where` clause for descending `(createdAt DESC, id DESC)`
 * cursor pagination so newly created posts never cause skipped or duplicate items.
 */
function cursorWhere(cursor?: string | null) {
  const decoded = decodeCursor(cursor);
  if (!decoded) return undefined;

  return {
    OR: [
      { createdAt: { lt: decoded.createdAt } },
      {
        createdAt: decoded.createdAt,
        id: { lt: decoded.id },
      },
    ],
  };
}

/**
 * Loads the viewer's Home Following feed (accounts they follow + their own posts).
 * Uses `take: limit + 1` to detect whether another page exists without a separate count query.
 */
export async function getFollowingFeed(params: {
  viewerId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostFeedItem>> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 10), 1), 30);

  const followingRows = await prisma.follow.findMany({
    where: { followerId: params.viewerId },
    select: { followingId: true },
  });

  const authorIds = [
    params.viewerId,
    ...followingRows.map((row) => row.followingId),
  ];

  const afterClause = cursorWhere(params.cursor);

  const rows = await prisma.post.findMany({
    where: {
      authorId: { in: authorIds },
      ...(afterClause ?? {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      caption: true,
      mediaUrl: true,
      mediaType: true,
      createdAt: true,
      authorId: true,
      author: {
        select: {
          id: true,
          username: true,
          name: true,
          image: true,
        },
      },
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
      likes: {
        where: { userId: params.viewerId },
        select: { userId: true },
        take: 1,
      },
      bookmarks: {
        where: { userId: params.viewerId },
        select: { userId: true },
        take: 1,
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => ({
      id: row.id,
      caption: row.caption,
      mediaUrl: row.mediaUrl,
      mediaType: row.mediaType,
      createdAt: row.createdAt.toISOString(),
      author: row.author,
      likeCount: row._count.likes,
      commentCount: row._count.comments,
      likedByMe: row.likes.length > 0,
      bookmarkedByMe: row.bookmarks.length > 0,
      isOwner: row.authorId === params.viewerId,
    })),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}

/** Loads recent posts across Social Hub for the 3-column `/explore` discovery grid. */
export async function getExploreGrid(params: {
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const afterClause = cursorWhere(params.cursor);

  const rows = await prisma.post.findMany({
    where: afterClause,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      mediaUrl: true,
      mediaType: true,
      caption: true,
      createdAt: true,
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => ({
      id: row.id,
      mediaUrl: row.mediaUrl,
      mediaType: row.mediaType,
      caption: row.caption,
      likeCount: row._count.likes,
      commentCount: row._count.comments,
      createdAt: row.createdAt.toISOString(),
    })),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}

/** Loads a specific user's posts for the 3-column profile grid on `/u/[username]`. */
export async function getUserGridPosts(params: {
  profileUserId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const afterClause = cursorWhere(params.cursor);

  const rows = await prisma.post.findMany({
    where: {
      authorId: params.profileUserId,
      ...(afterClause ?? {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      mediaUrl: true,
      mediaType: true,
      caption: true,
      createdAt: true,
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => ({
      id: row.id,
      mediaUrl: row.mediaUrl,
      mediaType: row.mediaType,
      caption: row.caption,
      likeCount: row._count.likes,
      commentCount: row._count.comments,
      createdAt: row.createdAt.toISOString(),
    })),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}

/**
 * Loads a user's private Saved (bookmarked) posts for the `/u/[username]` Saved tab.
 * Strictly enforces `viewerId === profileUserId` so no one can ever read another user's bookmarks.
 */
export async function getSavedGridPosts(params: {
  profileUserId: string;
  viewerId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  if (params.profileUserId !== params.viewerId) {
    return { items: [], nextCursor: null };
  }

  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const decoded = decodeCursor(params.cursor);

  const rows = await prisma.bookmark.findMany({
    where: {
      userId: params.viewerId,
      ...(decoded
        ? {
            OR: [
              { createdAt: { lt: decoded.createdAt } },
              { createdAt: decoded.createdAt, postId: { lt: decoded.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
    take: limit + 1,
    select: {
      createdAt: true,
      postId: true,
      post: {
        select: {
          id: true,
          mediaUrl: true,
          mediaType: true,
          caption: true,
          createdAt: true,
          _count: {
            select: {
              likes: true,
              comments: true,
            },
          },
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => ({
      id: row.post.id,
      mediaUrl: row.post.mediaUrl,
      mediaType: row.post.mediaType,
      caption: row.post.caption,
      likeCount: row.post._count.likes,
      commentCount: row.post._count.comments,
      createdAt: row.post.createdAt.toISOString(),
    })),
    nextCursor:
      hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.postId) : null,
  };
}

/** Loads a single post by ID for the `/p/[id]` detail page (used in Milestone 6). */
export async function getPostById(
  postId: string,
  viewerId: string
): Promise<PostFeedItem | null> {
  const row = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      caption: true,
      mediaUrl: true,
      mediaType: true,
      createdAt: true,
      authorId: true,
      author: {
        select: {
          id: true,
          username: true,
          name: true,
          image: true,
        },
      },
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
      likes: {
        where: { userId: viewerId },
        select: { userId: true },
        take: 1,
      },
      bookmarks: {
        where: { userId: viewerId },
        select: { userId: true },
        take: 1,
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    caption: row.caption,
    mediaUrl: row.mediaUrl,
    mediaType: row.mediaType,
    createdAt: row.createdAt.toISOString(),
    author: row.author,
    likeCount: row._count.likes,
    commentCount: row._count.comments,
    likedByMe: row.likes.length > 0,
    bookmarkedByMe: row.bookmarks.length > 0,
    isOwner: row.authorId === viewerId,
  };
}
