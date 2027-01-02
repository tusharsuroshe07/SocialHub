"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { destroyCloudinaryAsset, getCloudinaryCloudName } from "@/lib/cloudinary";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { syncPostMentionsAndHashtags } from "@/lib/post-metadata";
import { canViewPost } from "@/lib/privacy";
import { prisma } from "@/lib/prisma";
import { isPostLocked } from "@/lib/time-capsule";
import { createPostSchema, updatePostCaptionSchema } from "@/lib/validations/post";

/**
 * Creates a new visual post (photo or video REQUIRED; caption optional).
 * Re-validates the Cloudinary URL against our configured cloud name on the server.
 */
export async function createPost(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = createPostSchema(getCloudinaryCloudName()).safeParse(input);

  if (!parsed.success) {
    return fail(
      parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.",
      zodFieldErrors(parsed.error.issues)
    );
  }

  let validInspiredById: string | null = null;
  if (parsed.data.inspiredById) {
    const parent = await prisma.post.findUnique({
      where: { id: parsed.data.inspiredById },
      select: { id: true, authorId: true, audience: true, unlockAt: true },
    });
    if (!parent) {
      return fail("The post you selected as inspiration was not found.");
    }
    if (parent.authorId !== user.id && isPostLocked(parent.unlockAt)) {
      return fail("You cannot use a locked Time Capsule as inspiration.");
    }
    const canSeeParent = await canViewPost(
      { authorId: parent.authorId, audience: parent.audience },
      user.id
    );
    if (!canSeeParent) {
      return fail("You do not have access to that inspiration post.");
    }
    validInspiredById = parent.id;
  }

  try {
    const post = await prisma.post.create({
      data: {
        authorId: user.id,
        caption: parsed.data.caption ?? null,
        mediaUrl: parsed.data.mediaUrl,
        mediaPublicId: parsed.data.mediaPublicId,
        mediaType: parsed.data.mediaType,
        audience: parsed.data.audience,
        unlockAt: parsed.data.unlockAt ?? null,
        inspiredById: validInspiredById,
        mediaItems: {
          create: parsed.data.mediaItems.map((item, position) => ({
            url: item.mediaUrl,
            publicId: item.mediaPublicId,
            mediaType: item.mediaType,
            position,
          })),
        },
      },
      select: { id: true },
    });

    await syncPostMentionsAndHashtags({
      postId: post.id,
      authorId: user.id,
      caption: parsed.data.caption ?? null,
      isLockedCapsule: isPostLocked(parsed.data.unlockAt),
      audience: parsed.data.audience,
    });

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath("/notifications");
    revalidatePath(`/u/${user.username}`);

    return ok({ id: post.id });
  } catch (error) {
    console.error("createPost failed:", error);
    return fail("Could not publish post right now. Please try again.");
  }
}

/**
 * Deletes a post only if it belongs to the currently signed-in user.
 * Removes the database row first, then runs best-effort Cloudinary cleanup.
 */
export async function deletePost(
  postId: string
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  if (!postId) {
    return fail("Post ID is required.");
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      authorId: true,
      mediaPublicId: true,
      mediaType: true,
      mediaItems: {
        select: {
          publicId: true,
          mediaType: true,
        },
      },
    },
  });

  if (!post) {
    return fail("Post not found.");
  }

  // Server-side ownership check: never trust the UI alone to hide delete buttons.
  if (post.authorId !== user.id) {
    return fail("You can only delete your own posts.");
  }

  try {
    await prisma.post.delete({ where: { id: post.id } });
  } catch (error) {
    console.error("deletePost failed:", error);
    return fail("Could not delete post right now. Please try again.");
  }

  // Clean up every carousel slide (deduplicated with the legacy cover column).
  const assets = new Map<string, "image" | "video">();
  assets.set(
    post.mediaPublicId,
    post.mediaType === "VIDEO" ? "video" : "image"
  );
  for (const slide of post.mediaItems ?? []) {
    assets.set(slide.publicId, slide.mediaType === "VIDEO" ? "video" : "image");
  }
  for (const [publicId, resourceType] of assets.entries()) {
    void destroyCloudinaryAsset(publicId, resourceType);
  }

  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath(`/u/${user.username}`);

  return ok({ id: post.id });
}

/**
 * Updates (or clears) a post's caption only if it belongs to the signed-in user.
 * Media stays unchanged; blank/whitespace captions are stored as `null`.
 */
export async function updatePostCaption(
  input: unknown
): Promise<ActionResult<{ id: string; caption: string | null }>> {
  const user = await requireUser();
  const parsed = updatePostCaptionSchema.safeParse(input);

  if (!parsed.success) {
    return fail(
      parsed.error.issues[0]?.message ?? "Please fix the caption.",
      zodFieldErrors(parsed.error.issues)
    );
  }

  const post = await prisma.post.findUnique({
    where: { id: parsed.data.postId },
    select: { id: true, authorId: true, unlockAt: true, audience: true },
  });

  if (!post) {
    return fail("Post not found.");
  }

  // Server-side ownership check: never trust the UI alone to hide the edit button.
  if (post.authorId !== user.id) {
    return fail("You can only edit your own posts.");
  }

  try {
    const updated = await prisma.post.update({
      where: { id: post.id },
      data: { caption: parsed.data.caption },
      select: { id: true, caption: true },
    });

    await syncPostMentionsAndHashtags({
      postId: post.id,
      authorId: user.id,
      caption: updated.caption,
      isLockedCapsule: isPostLocked(post.unlockAt),
      audience: post.audience,
    });

    revalidatePath("/");
    revalidatePath("/explore");
    revalidatePath("/notifications");
    revalidatePath(`/u/${user.username}`);
    revalidatePath(`/p/${post.id}`);

    return ok(updated);
  } catch (error) {
    console.error("updatePostCaption failed:", error);
    return fail("Could not update caption right now. Please try again.");
  }
}
