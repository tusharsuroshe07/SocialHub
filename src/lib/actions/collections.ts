"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";
import { canViewPost } from "@/lib/privacy";
import {
  createCollectionSchema,
  saveToCollectionSchema,
} from "@/lib/validations/collection";

function getPrismaCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

/** Creates a private Saved collection board owned by the signed-in user. */
export async function createCollection(
  input: unknown
): Promise<ActionResult<{ id: string; name: string }>> {
  const user = await requireUser();
  const parsed = createCollectionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid collection name.");
  }

  try {
    const created = await prisma.collection.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
      },
      select: { id: true, name: true },
    });

    revalidatePath(`/u/${user.username}`);
    return ok(created);
  } catch (error) {
    if (getPrismaCode(error) === "P2002") {
      return fail("You already have a collection with that name.");
    }
    console.error("createCollection failed:", error);
    return fail("Could not create collection right now.");
  }
}

/**
 * Deletes a user's collection board. Saved posts inside it remain in "All saved"
 * (`Bookmark.collectionId` uses `onDelete: SetNull`).
 */
export async function deleteCollection(
  collectionId: string
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  if (!collectionId) {
    return fail("Collection ID is required.");
  }

  const existing = await prisma.collection.findUnique({
    where: { id: collectionId },
    select: { id: true, userId: true },
  });
  if (!existing) {
    return fail("Collection not found.");
  }
  if (existing.userId !== user.id) {
    return fail("You can only delete your own collections.");
  }

  await prisma.collection.delete({ where: { id: existing.id } });
  revalidatePath(`/u/${user.username}`);
  return ok({ id: existing.id });
}

/**
 * Saves a post (or moves an already-saved post) into a specific collection board,
 * or into "All saved" when `collectionId` is null/undefined.
 * Strictly verifies the viewer owns the target collection.
 */
export async function savePostToCollection(
  input: unknown
): Promise<ActionResult<{ bookmarked: boolean; collectionId: string | null }>> {
  const user = await requireUser();
  const parsed = saveToCollectionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid save request.");
  }

  const { postId } = parsed.data;
  const targetCollectionId = parsed.data.collectionId ?? null;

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

  if (targetCollectionId) {
    const collection = await prisma.collection.findUnique({
      where: { id: targetCollectionId },
      select: { id: true, userId: true },
    });
    if (!collection || collection.userId !== user.id) {
      return fail("Collection not found.");
    }
  }

  try {
    await prisma.bookmark.upsert({
      where: {
        userId_postId: {
          userId: user.id,
          postId: post.id,
        },
      },
      create: {
        userId: user.id,
        postId: post.id,
        collectionId: targetCollectionId,
      },
      update: {
        collectionId: targetCollectionId,
      },
    });
  } catch (error) {
    console.error("savePostToCollection failed:", error);
    return fail("Could not update saved collection right now.");
  }

  revalidatePath("/");
  revalidatePath(`/p/${post.id}`);
  revalidatePath(`/u/${user.username}`);

  return ok({ bookmarked: true, collectionId: targetCollectionId });
}
