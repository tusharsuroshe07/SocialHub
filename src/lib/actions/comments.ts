"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { createNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { canViewPost } from "@/lib/privacy";
import type { CommentDTO } from "@/lib/queries/comments";
import { isPostLocked } from "@/lib/time-capsule";
import { commentSchema } from "@/lib/validations/comment";

/** Creates a validated comment on an existing post and returns the created DTO. */
export async function createComment(
  postId: string,
  input: unknown
): Promise<ActionResult<CommentDTO>> {
  const user = await requireUser();
  if (!postId) {
    return fail("Post ID is required.");
  }

  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      parsed.error.issues[0]?.message ?? "Invalid comment.",
      zodFieldErrors(parsed.error.issues)
    );
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true, unlockAt: true },
  });
  if (!post) {
    return fail("Post not found.");
  }

  // Prevent commenting on someone else's private/close-friends post or locked time capsule.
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

  const created = await prisma.comment.create({
    data: {
      postId: post.id,
      authorId: user.id,
      content: parsed.data.content,
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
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

  await createNotification({
    recipientId: post.authorId,
    actorId: user.id,
    type: "COMMENT",
    postId: post.id,
    commentId: created.id,
  });

  revalidatePath("/");
  revalidatePath("/notifications");
  revalidatePath(`/p/${post.id}`);

  return ok({
    id: created.id,
    content: created.content,
    createdAt: created.createdAt.toISOString(),
    author: created.author,
    isOwner: true,
  });
}

/** Deletes a comment only if the signed-in user authored it. */
export async function deleteComment(
  commentId: string
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  if (!commentId) {
    return fail("Comment ID is required.");
  }

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, authorId: true, postId: true },
  });
  if (!comment) {
    return fail("Comment not found.");
  }

  if (comment.authorId !== user.id) {
    return fail("You can only delete your own comments.");
  }

  await prisma.comment.delete({ where: { id: comment.id } });

  revalidatePath("/");
  revalidatePath(`/p/${comment.postId}`);

  return ok({ id: comment.id });
}
