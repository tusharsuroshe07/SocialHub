"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";

/**
 * Marks a single notification as read for its recipient only.
 * Refuses to modify another user's notifications.
 */
export async function markNotificationRead(
  notificationId: string
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  if (!notificationId) {
    return fail("Notification ID is required.");
  }

  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, recipientId: true, readAt: true },
  });

  if (!notification) {
    return fail("Notification not found.");
  }

  if (notification.recipientId !== user.id) {
    return fail("You can only manage your own notifications.");
  }

  if (!notification.readAt) {
    await prisma.notification.update({
      where: { id: notification.id },
      data: { readAt: new Date() },
    });
  }

  revalidatePath("/", "layout");
  revalidatePath("/notifications");

  return ok({ id: notification.id });
}

/** Marks all unread notifications belonging to the signed-in user as read. */
export async function markAllNotificationsRead(): Promise<
  ActionResult<{ updated: number }>
> {
  const user = await requireUser();

  const result = await prisma.notification.updateMany({
    where: { recipientId: user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/", "layout");
  revalidatePath("/notifications");

  return ok({ updated: result.count });
}
