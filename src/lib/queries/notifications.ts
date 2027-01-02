import { prisma } from "@/lib/prisma";
import type { PaginatedResult } from "@/lib/queries/posts";

export interface NotificationDTO {
  id: string;
  type: "LIKE" | "COMMENT" | "FOLLOW" | "FOLLOW_REQUEST" | "MENTION";
  readAt: string | null;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    name: string | null;
    image: string | null;
  };
  post: {
    id: string;
    mediaUrl: string;
    mediaType: "IMAGE" | "VIDEO";
  } | null;
}

function encodeCursor(createdAt: Date, id: string): string {
  return `${createdAt.toISOString()}__${id}`;
}

function decodeCursor(cursor?: string | null): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  const idx = cursor.indexOf("__");
  if (idx === -1) return null;
  const createdAt = new Date(cursor.slice(0, idx));
  const id = cursor.slice(idx + 2);
  if (!id || Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}

/** Loads the signed-in user's notifications newest-first with cursor pagination. */
export async function getNotifications(params: {
  viewerId: string;
  cursor?: string | null;
  limit?: number;
}): Promise<PaginatedResult<NotificationDTO>> {
  const limit = Math.min(Math.max(Math.floor(params.limit ?? 20), 1), 50);
  const decoded = decodeCursor(params.cursor);

  const rows = await prisma.notification.findMany({
    where: {
      recipientId: params.viewerId,
      ...(decoded
        ? {
            OR: [
              { createdAt: { lt: decoded.createdAt } },
              { createdAt: decoded.createdAt, id: { lt: decoded.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      type: true,
      readAt: true,
      createdAt: true,
      actor: {
        select: {
          id: true,
          username: true,
          name: true,
          image: true,
        },
      },
      post: {
        select: {
          id: true,
          mediaUrl: true,
          mediaType: true,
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
      type: row.type,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      actor: row.actor,
      post: row.post,
    })),
    nextCursor: hasMore && lastRow ? encodeCursor(lastRow.createdAt, lastRow.id) : null,
  };
}

/** Returns how many unread notifications belong to `viewerId` (indexed query). */
export async function getUnreadNotificationCount(viewerId: string): Promise<number> {
  return prisma.notification.count({
    where: {
      recipientId: viewerId,
      readAt: null,
    },
  });
}
