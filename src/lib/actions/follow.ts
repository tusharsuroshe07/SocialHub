"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { createNotification, removeNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

function getPrismaCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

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
  try {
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
  } catch (error) {
    const code = getPrismaCode(error);
    // Treat concurrent double-clicks idempotently instead of throwing.
    if (code === "P2002") {
      following = true;
    } else if (code === "P2025") {
      following = false;
    } else {
      console.error("toggleFollow failed:", error);
      return fail("Could not update follow status right now.");
    }
  }

  const followerCount = await prisma.follow.count({
    where: { followingId: target.id },
  });

  if (following) {
    await createNotification({
      recipientId: target.id,
      actorId: user.id,
      type: "FOLLOW",
    });
  } else {
    await removeNotification({
      recipientId: target.id,
      actorId: user.id,
      type: "FOLLOW",
    });
  }

  revalidatePath("/");
  revalidatePath("/search");
  revalidatePath("/notifications");
  revalidatePath(`/u/${target.username}`);
  revalidatePath(`/u/${user.username}`);

  return ok({ following, followerCount });
}
