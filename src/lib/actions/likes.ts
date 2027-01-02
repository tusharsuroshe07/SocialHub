"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { createNotification, removeNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { canViewPost } from "@/lib/privacy";
import { isPostLocked } from "@/lib/time-capsule";

function getPrismaCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

/**
 * Toggles a Like on `postId` for the signed-in user.
 * Handles concurrent double-clicks gracefully (P2002 / P2025) and returns
 * the authoritative `likeCount` from PostgreSQL.
 */
export async function toggleLike(
  postId: string
): Promise<ActionResult<{ liked: boolean; likeCount: number }>> {
  const user = await requireUser();
  if (!postId) {
    return fail("Post ID is required.");
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true, unlockAt: true },
  });
  if (!post) {
    return fail("Post not found.");
  }

  // Prevent liking someone else's private/close-friends post or locked time capsule.
  if (post.authorId !== user.id) {
    if (isPostLocked(post.unlockAt)) {
      return fail("This time capsule is still locked.");
    }
    const allowed = await canViewPost(
      { authorId: post.authorId, audience: post.audience },
      user.id
    );
    if (!allowed) {
      return fail("You do not have access to this post.");
    }
  }

  const existing = await prisma.like.findUnique({
    where: { userId_postId: { userId: user.id, postId: post.id } },
    select: { userId: true },
  });

  let liked: boolean;
  try {
    if (existing) {
      await prisma.like.delete({
        where: { userId_postId: { userId: user.id, postId: post.id } },
      });
      liked = false;
    } else {
      await prisma.like.create({
        data: { userId: user.id, postId: post.id },
      });
      liked = true;
    }
  } catch (error) {
    const code = getPrismaCode(error);
    if (code === "P2002") {
      liked = true;
    } else if (code === "P2025") {
      liked = false;
    } else {
      console.error("toggleLike failed:", error);
      return fail("Could not update like right now.");
    }
  }

  const likeCount = await prisma.like.count({ where: { postId: post.id } });

  if (liked) {
    await createNotification({
      recipientId: post.authorId,
      actorId: user.id,
      type: "LIKE",
      postId: post.id,
    });
  } else {
    await removeNotification({
      recipientId: post.authorId,
      actorId: user.id,
      type: "LIKE",
      postId: post.id,
    });
  }

  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath("/notifications");
  revalidatePath(`/p/${post.id}`);

  return ok({ liked, likeCount });
}
