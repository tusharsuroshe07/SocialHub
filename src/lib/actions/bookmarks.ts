"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";
import { canViewPost } from "@/lib/privacy";

function getPrismaCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

/**
 * Toggles a private Bookmark (Saved post) for the signed-in user.
 * Saved posts are only ever visible on the owner's own profile Saved tab.
 */
export async function toggleBookmark(
  postId: string
): Promise<ActionResult<{ bookmarked: boolean }>> {
  const user = await requireUser();
  if (!postId) {
    return fail("Post ID is required.");
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true },
  });
  if (!post) {
    return fail("Post not found.");
  }

  if (post.authorId !== user.id) {
    const allowed = await canViewPost(
      { authorId: post.authorId, audience: post.audience },
      user.id
    );
    if (!allowed) {
      return fail("You do not have access to this post.");
    }
  }

  const existing = await prisma.bookmark.findUnique({
    where: { userId_postId: { userId: user.id, postId: post.id } },
    select: { userId: true },
  });

  let bookmarked: boolean;
  try {
    if (existing) {
      await prisma.bookmark.delete({
        where: { userId_postId: { userId: user.id, postId: post.id } },
      });
      bookmarked = false;
    } else {
      await prisma.bookmark.create({
        data: { userId: user.id, postId: post.id },
      });
      bookmarked = true;
    }
  } catch (error) {
    const code = getPrismaCode(error);
    if (code === "P2002") {
      bookmarked = true;
    } else if (code === "P2025") {
      bookmarked = false;
    } else {
      console.error("toggleBookmark failed:", error);
      return fail("Could not save post right now.");
    }
  }

  revalidatePath("/");
  revalidatePath(`/p/${post.id}`);
  revalidatePath(`/u/${user.username}`);

  return ok({ bookmarked });
}
