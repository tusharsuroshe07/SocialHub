import { prisma } from "@/lib/prisma";
import {
  canViewPost,
  canViewUserContent,
  visibleAuthorWhere,
  visiblePostAudienceWhere,
} from "@/lib/privacy";
import { normalizeTag } from "@/lib/rich-text";
import { isPostLocked } from "@/lib/time-capsule";

// None of these queries select `passwordHash` or `email` so private account
// fields are never serialized into feeds, grids, or API responses.

export interface PostAuthorDTO {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
}

export interface PostMediaItem {
  url: string;
  mediaType: "IMAGE" | "VIDEO";
}

export interface InspirationSummary {
  id: string;
  authorUsername: string;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
}

export interface PostFeedItem {
  id: string;
  caption: string | null;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  mediaItems: PostMediaItem[];
  audience: "PUBLIC" | "CLOSE_FRIENDS";
  unlockAt: string | null;
  isLocked: boolean;
  inspiredBy?: InspirationSummary | null;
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
  mediaCount: number;
  audience: "PUBLIC" | "CLOSE_FRIENDS";
  caption: string | null;
  unlockAt: string | null;
  isLocked: boolean;
  isOwner: boolean;
  likeCount: number;
  commentCount: number;
  createdAt: string;
}

/**
 * Redacts media URL, carousel slides, and caption on the server for locked
 * time-capsule posts viewed by anyone other than the author so secrets never
 * leak in HTML or JSON.
 */
function redactCapsuleContent(params: {
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  mediaItems?: PostMediaItem[];
  caption: string | null;
  unlockAt: Date | null;
  isOwner: boolean;
}) {
  const isLocked = isPostLocked(params.unlockAt);
  const hideFromViewer = isLocked && !params.isOwner;
  const resolvedItems: PostMediaItem[] =
    params.mediaItems && params.mediaItems.length > 0
      ? params.mediaItems
      : [{ url: params.mediaUrl, mediaType: params.mediaType }];

  return {
    mediaUrl: hideFromViewer ? "" : params.mediaUrl,
    caption: hideFromViewer ? null : params.caption,
    mediaItems: hideFromViewer ? [] : resolvedItems,
    unlockAt: params.unlockAt ? params.unlockAt.toISOString() : null,
    isLocked,
  };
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
  const afterClause = cursorWhere(params.cursor);

  // Filter followed authors directly in PostgreSQL so loading the Home feed
  // takes 1 round trip instead of querying `follow.findMany()` first.
  const rows = await prisma.post.findMany({
    where: {
      AND: [
        {
          OR: [
            { authorId: params.viewerId },
            { author: { followers: { some: { followerId: params.viewerId } } } },
          ],
        },
        visiblePostAudienceWhere(params.viewerId),
        ...(afterClause ? [afterClause] : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      caption: true,
      mediaUrl: true,
      mediaType: true,
      audience: true,
      unlockAt: true,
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
      mediaItems: {
        orderBy: { position: "asc" },
        select: {
          url: true,
          mediaType: true,
        },
      },
      inspiredBy: {
        select: {
          id: true,
          authorId: true,
          audience: true,
          mediaUrl: true,
          mediaType: true,
          unlockAt: true,
          author: {
            select: { username: true },
          },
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
    items: pageRows.map((row) => {
      const isOwner = row.authorId === params.viewerId;
      const capsule = redactCapsuleContent({
        mediaUrl: row.mediaUrl,
        mediaType: row.mediaType,
        mediaItems: row.mediaItems,
        caption: row.caption,
        unlockAt: row.unlockAt,
        isOwner,
      });
      return {
        id: row.id,
        ...capsule,
        mediaType: row.mediaType,
        audience: row.audience,
        createdAt: row.createdAt.toISOString(),
        author: row.author,
        likeCount: row._count.likes,
        commentCount: row._count.comments,
        likedByMe: row.likes.length > 0,
        bookmarkedByMe: row.bookmarks.length > 0,
        isOwner,
      };
    }),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}

/** Loads recent posts across Social Hub for the 3-column `/explore` discovery grid. */
export async function getExploreGrid(params: {
  viewerId?: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const afterClause = cursorWhere(params.cursor);

  const rows = await prisma.post.findMany({
    where: {
      AND: [
        { author: visibleAuthorWhere(params.viewerId) },
        visiblePostAudienceWhere(params.viewerId),
        ...(afterClause ? [afterClause] : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      authorId: true,
      mediaUrl: true,
      mediaType: true,
      audience: true,
      caption: true,
      unlockAt: true,
      createdAt: true,
      _count: {
        select: {
          likes: true,
          comments: true,
          mediaItems: true,
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => {
      const isOwner = Boolean(params.viewerId && row.authorId === params.viewerId);
      const capsule = redactCapsuleContent({
        mediaUrl: row.mediaUrl,
        mediaType: row.mediaType,
        caption: row.caption,
        unlockAt: row.unlockAt,
        isOwner,
      });
      return {
        id: row.id,
        mediaUrl: capsule.mediaUrl,
        caption: capsule.caption,
        unlockAt: capsule.unlockAt,
        isLocked: capsule.isLocked,
        mediaType: row.mediaType,
        audience: row.audience,
        mediaCount: Math.max(row._count.mediaItems ?? 0, 1),
        isOwner,
        likeCount: row._count.likes,
        commentCount: row._count.comments,
        createdAt: row.createdAt.toISOString(),
      };
    }),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}

/** Loads a specific user's posts for the 3-column profile grid on `/u/[username]`. */
export async function getUserGridPosts(params: {
  profileUserId: string;
  viewerId?: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  const allowed = await canViewUserContent(params.profileUserId, params.viewerId);
  if (!allowed) {
    return { items: [], nextCursor: null };
  }

  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const afterClause = cursorWhere(params.cursor);

  const rows = await prisma.post.findMany({
    where: {
      AND: [
        { authorId: params.profileUserId },
        visiblePostAudienceWhere(params.viewerId),
        ...(afterClause ? [afterClause] : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      authorId: true,
      mediaUrl: true,
      mediaType: true,
      audience: true,
      caption: true,
      unlockAt: true,
      createdAt: true,
      _count: {
        select: {
          likes: true,
          comments: true,
          mediaItems: true,
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => {
      const isOwner = Boolean(params.viewerId && row.authorId === params.viewerId);
      const capsule = redactCapsuleContent({
        mediaUrl: row.mediaUrl,
        mediaType: row.mediaType,
        caption: row.caption,
        unlockAt: row.unlockAt,
        isOwner,
      });
      return {
        id: row.id,
        mediaUrl: capsule.mediaUrl,
        caption: capsule.caption,
        unlockAt: capsule.unlockAt,
        isLocked: capsule.isLocked,
        mediaType: row.mediaType,
        audience: row.audience,
        mediaCount: Math.max(row._count.mediaItems ?? 0, 1),
        isOwner,
        likeCount: row._count.likes,
        commentCount: row._count.comments,
        createdAt: row.createdAt.toISOString(),
      };
    }),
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
  collectionId?: string | null;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  if (params.profileUserId !== params.viewerId) {
    return { items: [], nextCursor: null };
  }

  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const decoded = decodeCursor(params.cursor);
  const collectionFilter =
    params.collectionId && params.collectionId !== "all"
      ? { collectionId: params.collectionId }
      : {};

  const rows = await prisma.bookmark.findMany({
    where: {
      userId: params.viewerId,
      ...collectionFilter,
      post: {
        AND: [
          { author: visibleAuthorWhere(params.viewerId) },
          visiblePostAudienceWhere(params.viewerId),
        ],
      },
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
          authorId: true,
          mediaUrl: true,
          mediaType: true,
          audience: true,
          caption: true,
          unlockAt: true,
          createdAt: true,
          _count: {
            select: {
              likes: true,
              comments: true,
              mediaItems: true,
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
    items: pageRows.map((row) => {
      const isOwner = row.post.authorId === params.viewerId;
      const capsule = redactCapsuleContent({
        mediaUrl: row.post.mediaUrl,
        mediaType: row.post.mediaType,
        caption: row.post.caption,
        unlockAt: row.post.unlockAt,
        isOwner,
      });
      return {
        id: row.post.id,
        mediaUrl: capsule.mediaUrl,
        caption: capsule.caption,
        unlockAt: capsule.unlockAt,
        isLocked: capsule.isLocked,
        mediaType: row.post.mediaType,
        audience: row.post.audience,
        mediaCount: Math.max(row.post._count.mediaItems ?? 0, 1),
        isOwner,
        likeCount: row.post._count.likes,
        commentCount: row.post._count.comments,
        createdAt: row.post.createdAt.toISOString(),
      };
    }),
    nextCursor:
      hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.postId) : null,
  };
}

/** Loads a single post by ID for the `/p/[id]` detail page. */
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
      audience: true,
      unlockAt: true,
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
      mediaItems: {
        orderBy: { position: "asc" },
        select: {
          url: true,
          mediaType: true,
        },
      },
      inspiredBy: {
        select: {
          id: true,
          authorId: true,
          audience: true,
          mediaUrl: true,
          mediaType: true,
          unlockAt: true,
          author: {
            select: { username: true },
          },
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

  const isOwner = row.authorId === viewerId;
  if (!isOwner) {
    const allowed = await canViewPost(
      { authorId: row.authorId, audience: row.audience },
      viewerId
    );
    if (!allowed) {
      return null;
    }
  }

  let inspiredBy: InspirationSummary | null = null;
  if (row.inspiredBy) {
    const parent = row.inspiredBy;
    const parentIsOwner = parent.authorId === viewerId;
    const parentUnlocked = parentIsOwner || !isPostLocked(parent.unlockAt);
    if (parentUnlocked) {
      const canSeeParent = await canViewPost(
        { authorId: parent.authorId, audience: parent.audience },
        viewerId
      );
      if (canSeeParent) {
        inspiredBy = {
          id: parent.id,
          authorUsername: parent.author.username,
          mediaUrl: parent.mediaUrl,
          mediaType: parent.mediaType,
        };
      }
    }
  }

  const capsule = redactCapsuleContent({
    mediaUrl: row.mediaUrl,
    mediaType: row.mediaType,
    mediaItems: row.mediaItems,
    caption: row.caption,
    unlockAt: row.unlockAt,
    isOwner,
  });

  return {
    id: row.id,
    ...capsule,
    mediaType: row.mediaType,
    audience: row.audience,
    inspiredBy,
    createdAt: row.createdAt.toISOString(),
    author: row.author,
    likeCount: row._count.likes,
    commentCount: row._count.comments,
    likedByMe: row.likes.length > 0,
    bookmarkedByMe: row.bookmarks.length > 0,
    isOwner,
  };
}

/**
 * Loads a safe preview of an inspiration source post for `/create?inspiredBy=...`.
 * Returns `null` if missing, locked by another user, or inaccessible to the viewer.
 */
export async function getInspirationSource(
  postId: string,
  viewerId: string
): Promise<InspirationSummary | null> {
  if (!postId) return null;

  const row = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      audience: true,
      mediaUrl: true,
      mediaType: true,
      unlockAt: true,
      author: { select: { username: true } },
    },
  });
  if (!row) return null;
  if (row.authorId !== viewerId && isPostLocked(row.unlockAt)) return null;

  const allowed = await canViewPost(
    { authorId: row.authorId, audience: row.audience },
    viewerId
  );
  if (!allowed) return null;

  return {
    id: row.id,
    authorUsername: row.author.username,
    mediaUrl: row.mediaUrl,
    mediaType: row.mediaType,
  };
}

/**
 * Loads visible posts inspired by `postId` for the remix strip on `/p/[id]`.
 * Respects private accounts, Close Friends audiences, and locked Time Capsules.
 */
export async function getInspiredByPost(
  postId: string,
  viewerId: string,
  limit = 12
): Promise<InspirationSummary[]> {
  const now = new Date();
  const rows = await prisma.post.findMany({
    where: {
      AND: [
        { inspiredById: postId },
        { author: visibleAuthorWhere(viewerId) },
        visiblePostAudienceWhere(viewerId),
        {
          OR: [
            { unlockAt: null },
            { unlockAt: { lte: now } },
            { authorId: viewerId },
          ],
        },
      ],
    },
    orderBy: [{ createdAt: "desc" }],
    take: Math.min(Math.max(Math.floor(limit), 1), 24),
    select: {
      id: true,
      mediaUrl: true,
      mediaType: true,
      author: { select: { username: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    authorUsername: row.author.username,
    mediaUrl: row.mediaUrl,
    mediaType: row.mediaType,
  }));
}

/**
 * Loads posts matching an exact `#hashtag` for the 3-column `/tags/[tag]` grid.
 * Excludes other users' locked Time-Capsule posts so nobody can probe hidden
 * capsule captions by searching tags.
 */
export async function getTagGridPosts(params: {
  tag: string;
  viewerId?: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<PostGridTile>> {
  const normalized = normalizeTag(params.tag);
  if (!normalized) {
    return { items: [], nextCursor: null };
  }

  const limit = Math.min(Math.max(Math.floor(params.limit ?? 18), 1), 36);
  const afterClause = cursorWhere(params.cursor);
  const now = new Date();

  // Query via indexed PostHashtag -> Hashtag join so exact tag lookups stay fast at scale.
  const rows = await prisma.post.findMany({
    where: {
      AND: [
        {
          hashtags: {
            some: {
              hashtag: { name: normalized },
            },
          },
        },
        { author: visibleAuthorWhere(params.viewerId) },
        visiblePostAudienceWhere(params.viewerId),
        {
          OR: [
            { unlockAt: null },
            { unlockAt: { lte: now } },
            ...(params.viewerId ? [{ authorId: params.viewerId }] : []),
          ],
        },
        ...(afterClause ? [afterClause] : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      authorId: true,
      mediaUrl: true,
      mediaType: true,
      audience: true,
      caption: true,
      unlockAt: true,
      createdAt: true,
      _count: {
        select: {
          likes: true,
          comments: true,
          mediaItems: true,
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => {
      const isOwner = Boolean(params.viewerId && row.authorId === params.viewerId);
      const capsule = redactCapsuleContent({
        mediaUrl: row.mediaUrl,
        mediaType: row.mediaType,
        caption: row.caption,
        unlockAt: row.unlockAt,
        isOwner,
      });
      return {
        id: row.id,
        mediaUrl: capsule.mediaUrl,
        caption: capsule.caption,
        unlockAt: capsule.unlockAt,
        isLocked: capsule.isLocked,
        mediaType: row.mediaType,
        audience: row.audience,
        mediaCount: Math.max(row._count.mediaItems ?? 0, 1),
        isOwner,
        likeCount: row._count.likes,
        commentCount: row._count.comments,
        createdAt: row.createdAt.toISOString(),
      };
    }),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}
