"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";

/**
 * Adds or removes a user from the signed-in owner's private Close Friends list.
 * Close Friends membership itself is never exposed to other users.
 */
export async function toggleCloseFriend(
  friendUserId: string
): Promise<ActionResult<{ isCloseFriend: boolean }>> {
  const user = await requireUser();
  if (!friendUserId || friendUserId === user.id) {
    return fail("You cannot add yourself to Close Friends.");
  }

  const target = await prisma.user.findUnique({
    where: { id: friendUserId },
    select: { id: true },
  });
  if (!target) {
    return fail("User not found.");
  }

  const existing = await prisma.closeFriend.findUnique({
    where: {
      ownerId_friendId: {
        ownerId: user.id,
        friendId: target.id,
      },
    },
    select: { ownerId: true },
  });

  try {
    if (existing) {
      await prisma.closeFriend.delete({
        where: {
          ownerId_friendId: {
            ownerId: user.id,
            friendId: target.id,
          },
        },
      });
    } else {
      await prisma.closeFriend.create({
        data: {
          ownerId: user.id,
          friendId: target.id,
        },
      });
    }
  } catch (error) {
    console.error("toggleCloseFriend failed:", error);
    return fail("Could not update Close Friends right now.");
  }

  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath("/settings/close-friends");
  revalidatePath(`/u/${user.username}`);

  return ok({ isCloseFriend: !existing });
}
