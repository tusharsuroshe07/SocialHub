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
 * Toggles the Follow relationship (or FollowRequest for private accounts)
 * between the signed-in user and `targetUserId`.
 * Enforces self-follow prevention on the server and returns authoritative counts.
 */
export async function toggleFollow(
  targetUserId: string
): Promise<
  ActionResult<{ following: boolean; requested: boolean; followerCount: number }>
> {
  const user = await requireUser();

  if (!targetUserId || targetUserId === user.id) {
    return fail("You cannot follow yourself.");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, username: true, isPrivate: true },
  });

  if (!target) {
    return fail("User not found.");
  }

  const existingFollow = await prisma.follow.findUnique({
    where: {
      followerId_followingId: {
        followerId: user.id,
        followingId: target.id,
      },
    },
    select: { followerId: true },
  });

  let following = false;
  let requested = false;

  try {
    if (existingFollow) {
      await prisma.follow.delete({
        where: {
          followerId_followingId: {
            followerId: user.id,
            followingId: target.id,
          },
        },
      });
      await removeNotification({
        recipientId: target.id,
        actorId: user.id,
        type: "FOLLOW",
      });
      following = false;
      requested = false;
    } else if (target.isPrivate) {
      const existingRequest = await prisma.followRequest.findUnique({
        where: {
          fromId_toId: {
            fromId: user.id,
            toId: target.id,
          },
        },
        select: { id: true, status: true },
      });

      if (existingRequest && existingRequest.status === "PENDING") {
        await prisma.followRequest.delete({
          where: { id: existingRequest.id },
        });
        await removeNotification({
          recipientId: target.id,
          actorId: user.id,
          type: "FOLLOW_REQUEST",
        });
        requested = false;
      } else {
        await prisma.followRequest.upsert({
          where: {
            fromId_toId: {
              fromId: user.id,
              toId: target.id,
            },
          },
          create: {
            fromId: user.id,
            toId: target.id,
            status: "PENDING",
          },
          update: {
            status: "PENDING",
          },
        });
        await createNotification({
          recipientId: target.id,
          actorId: user.id,
          type: "FOLLOW_REQUEST",
        });
        requested = true;
      }
    } else {
      await prisma.follow.create({
        data: {
          followerId: user.id,
          followingId: target.id,
        },
      });
      await createNotification({
        recipientId: target.id,
        actorId: user.id,
        type: "FOLLOW",
      });
      following = true;
    }
  } catch (error) {
    const code = getPrismaCode(error);
    if (code === "P2002") {
      following = !target.isPrivate;
      requested = target.isPrivate;
    } else if (code === "P2025") {
      following = false;
      requested = false;
    } else {
      console.error("toggleFollow failed:", error);
      return fail("Could not update follow status right now.");
    }
  }

  const followerCount = await prisma.follow.count({
    where: { followingId: target.id },
  });

  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath("/search");
  revalidatePath("/notifications");
  revalidatePath(`/u/${target.username}`);
  revalidatePath(`/u/${user.username}`);

  return ok({ following, requested, followerCount });
}

/**
 * Lets a private account owner accept or decline a pending follow request.
 * Accept creates the `Follow` row atomically and clears the `FOLLOW_REQUEST` alert.
 */
export async function respondToFollowRequest(
  fromUserId: string,
  decision: "ACCEPT" | "DECLINE"
): Promise<ActionResult<{ status: "ACCEPTED" | "DECLINED" }>> {
  const user = await requireUser();
  if (!fromUserId || fromUserId === user.id) {
    return fail("Invalid follow request.");
  }

  const req = await prisma.followRequest.findUnique({
    where: { fromId_toId: { fromId: fromUserId, toId: user.id } },
    select: {
      id: true,
      status: true,
      from: { select: { username: true } },
    },
  });

  if (!req || req.status !== "PENDING") {
    return fail("Follow request not found.");
  }

  try {
    if (decision === "ACCEPT") {
      await prisma.$transaction([
        prisma.follow.upsert({
          where: {
            followerId_followingId: {
              followerId: fromUserId,
              followingId: user.id,
            },
          },
          create: {
            followerId: fromUserId,
            followingId: user.id,
          },
          update: {},
        }),
        prisma.followRequest.delete({ where: { id: req.id } }),
      ]);
      await removeNotification({
        recipientId: user.id,
        actorId: fromUserId,
        type: "FOLLOW_REQUEST",
      });
    } else {
      await prisma.followRequest.delete({ where: { id: req.id } });
      await removeNotification({
        recipientId: user.id,
        actorId: fromUserId,
        type: "FOLLOW_REQUEST",
      });
    }
  } catch (error) {
    console.error("respondToFollowRequest failed:", error);
    return fail("Could not process follow request right now.");
  }

  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath("/notifications");
  revalidatePath(`/u/${user.username}`);
  revalidatePath(`/u/${req.from.username}`);

  return ok({ status: decision === "ACCEPT" ? "ACCEPTED" : "DECLINED" });
}
