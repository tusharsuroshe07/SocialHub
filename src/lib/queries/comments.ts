import { prisma } from "@/lib/prisma";
import type { PaginatedResult } from "@/lib/queries/posts";

export interface CommentDTO {
  id: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    username: string;
    name: string | null;
    image: string | null;
  };
  isOwner: boolean;
}

function encodeCommentCursor(createdAt: Date, id: string): string {
  return `${createdAt.toISOString()}__${id}`;
}

function decodeCommentCursor(cursor?: string | null): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  const idx = cursor.indexOf("__");
  if (idx === -1) return null;
  const createdAt = new Date(cursor.slice(0, idx));
  const id = cursor.slice(idx + 2);
  if (!id || Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}

/**
 * Loads comments for a post oldest-first using ascending keyset cursor pagination
 * so threads read naturally while staying fast on popular posts.
 */
export async function getPostComments(params: {
  postId: string;
  viewerId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<CommentDTO>> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 20), 1), 50);
  const decoded = decodeCommentCursor(params.cursor);

  const rows = await prisma.comment.findMany({
    where: {
      postId: params.postId,
      ...(decoded
        ? {
            OR: [
              { createdAt: { gt: decoded.createdAt } },
              { createdAt: decoded.createdAt, id: { gt: decoded.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit + 1,
    select: {
      id: true,
      content: true,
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
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  return {
    items: pageRows.map((row) => ({
      id: row.id,
      content: row.content,
      createdAt: row.createdAt.toISOString(),
      author: row.author,
      isOwner: row.authorId === params.viewerId,
    })),
    nextCursor:
      hasMore && lastRow ? encodeCommentCursor(lastRow.createdAt, lastRow.id) : null,
  };
}
