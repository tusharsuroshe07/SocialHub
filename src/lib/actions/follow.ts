"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";

/**
 * Toggles the Follow relationship between the signed-in user and `targetUserId`.
 * Enforces self-follow prevention on the server and returns the updated follower count
 * so optimistic UI buttons stay in sync with PostgreSQL.
 */
export async function toggleFollow(
  targetUserId: string
): Promise<ActionResult<{ following: boolean; followerCount: number }>> {
  const user = await requireUser();

  if (!targetUserId || targetUserId === user.id) {
    return fail("You cannot follow yourself.");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, username: true },
  });

  if (!target) {
    return fail("User not found.");
  }

  // Composite primary key lookup (`followerId_followingId`).
  const existing = await prisma.follow.findUnique({
    where: {
      followerId_followingId: {
        followerId: user.id,
        followingId: target.id,
      },
    },
    select: { followerId: true },
  });

  let following: boolean;
  if (existing) {
    await prisma.follow.delete({
      where: {
        followerId_followingId: {
          followerId: user.id,
          followingId: target.id,
        },
      },
    });
    following = false;
  } else {
    await prisma.follow.create({
      data: {
        followerId: user.id,
        followingId: target.id,
      },
    });
    following = true;
  }

  const followerCount = await prisma.follow.count({
    where: { followingId: target.id },
  });

  revalidatePath("/");
  revalidatePath("/search");
  revalidatePath(`/u/${target.username}`);
  revalidatePath(`/u/${user.username}`);

  return ok({ following, followerCount });
}
