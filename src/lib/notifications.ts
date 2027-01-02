import { prisma } from "@/lib/prisma";

export type NotificationKind =
  | "LIKE"
  | "COMMENT"
  | "FOLLOW"
  | "FOLLOW_REQUEST"
  | "MENTION";

interface CreateNotificationInput {
  recipientId: string;
  actorId: string;
  type: NotificationKind;
  postId?: string | null;
  commentId?: string | null;
}

/**
 * Best-effort notification writer used by likes, comments, follows, mentions,
 * and follow requests.
 * - Never notifies a user about their own actions (`actorId === recipientId`).
 * - Deduplicates repeated LIKE / FOLLOW / FOLLOW_REQUEST / MENTION events so
 *   spam toggling or edits don't flood the recipient's activity feed.
 * - Logs errors without breaking the primary user action.
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<void> {
  if (!input.recipientId || input.actorId === input.recipientId) {
    return;
  }

  try {
    if (
      input.type === "LIKE" ||
      input.type === "FOLLOW" ||
      input.type === "FOLLOW_REQUEST" ||
      input.type === "MENTION"
    ) {
      const hasPost = input.type === "LIKE" || input.type === "MENTION";
      const existing = await prisma.notification.findFirst({
        where: {
          recipientId: input.recipientId,
          actorId: input.actorId,
          type: input.type,
          postId: hasPost ? (input.postId ?? null) : null,
        },
        select: { id: true },
      });
      if (existing) {
        return;
      }
    }

    await prisma.notification.create({
      data: {
        recipientId: input.recipientId,
        actorId: input.actorId,
        type: input.type,
        postId: input.postId ?? null,
        commentId: input.commentId ?? null,
      },
    });
  } catch (error) {
    console.error("createNotification failed:", error);
  }
}

/** Removes matching LIKE/FOLLOW/FOLLOW_REQUEST/MENTION notifications when undone or resolved. */
export async function removeNotification(input: {
  recipientId: string;
  actorId: string;
  type: "LIKE" | "FOLLOW" | "FOLLOW_REQUEST" | "MENTION";
  postId?: string | null;
}): Promise<void> {
  if (!input.recipientId || input.actorId === input.recipientId) {
    return;
  }

  const hasPost = input.type === "LIKE" || input.type === "MENTION";
  try {
    await prisma.notification.deleteMany({
      where: {
        recipientId: input.recipientId,
        actorId: input.actorId,
        type: input.type,
        postId: hasPost ? (input.postId ?? null) : null,
      },
    });
  } catch (error) {
    console.error("removeNotification failed:", error);
  }
}
