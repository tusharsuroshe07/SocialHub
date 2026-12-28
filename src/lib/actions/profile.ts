"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { destroyCloudinaryAsset, getCloudinaryCloudName } from "@/lib/cloudinary";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";
import { profileSchema } from "@/lib/validations/profile";

/** Returns true if a Prisma error is a unique constraint collision (P2002). */
function isUniqueUsernameError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  return (error as { code?: unknown }).code === "P2002";
}

/**
 * Updates the signed-in user's profile (name, username, bio, optional avatar).
 * Validates avatar URLs against our Cloudinary cloud name and cleans up the
 * previous avatar asset after saving the new one.
 */
export async function updateProfile(
  input: unknown
): Promise<ActionResult<{ username: string }>> {
  const user = await requireUser();
  const parsed = profileSchema(getCloudinaryCloudName()).safeParse(input);

  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", zodFieldErrors(parsed.error.issues));
  }

  const { name, username, bio, image, imagePublicId } = parsed.data;

  // Read existing avatar ID so we can delete it from Cloudinary after replacement.
  const existing = await prisma.user.findUnique({
    where: { id: user.id },
    select: { imagePublicId: true },
  });

  // Check if another user already owns the requested username (case-insensitive).
  const duplicate = await prisma.user.findFirst({
    where: {
      id: { not: user.id },
      username: { equals: username, mode: "insensitive" },
    },
    select: { id: true },
  });

  if (duplicate) {
    return fail("This username is already taken.", {
      username: ["This username is already taken."],
    });
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name,
        username,
        bio: bio ?? null,
        // Only touch avatar columns when the caller explicitly included `image`.
        ...(image !== undefined
          ? { image, imagePublicId: imagePublicId ?? null }
          : {}),
      },
    });
  } catch (error) {
    if (isUniqueUsernameError(error)) {
      return fail("This username is already taken.", {
        username: ["This username is already taken."],
      });
    }
    console.error("updateProfile failed:", error);
    return fail("Unable to update profile right now. Please try again.");
  }

  // Best-effort cleanup so replaced avatars don't pile up in Cloudinary storage.
  if (
    imagePublicId &&
    existing?.imagePublicId &&
    existing.imagePublicId !== imagePublicId
  ) {
    void destroyCloudinaryAsset(existing.imagePublicId, "image");
  }

  // Refresh affected Server Component caches (including old and new profile URLs).
  revalidatePath("/");
  revalidatePath("/settings/profile");
  revalidatePath(`/u/${user.username}`);
  revalidatePath(`/u/${username}`);

  return ok({ username });
}
