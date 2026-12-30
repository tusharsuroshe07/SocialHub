import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockFindFirst,
  mockCreate,
  mockDeleteMany,
  mockFindUnique,
  mockUpdate,
  mockUpdateMany,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockFindFirst: vi.fn(),
  mockCreate: vi.fn(),
  mockDeleteMany: vi.fn(),
  mockFindUnique: vi.fn(),
  mockUpdate: vi.fn(),
  mockUpdateMany: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    notification: {
      findFirst: mockFindFirst,
      create: mockCreate,
      deleteMany: mockDeleteMany,
      findUnique: mockFindUnique,
      update: mockUpdate,
      updateMany: mockUpdateMany,
    },
  },
}));

import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/actions/notifications";
import { createNotification } from "@/lib/notifications";

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "user_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
});

describe("createNotification", () => {
  it("skips self-notifications when actor equals recipient", async () => {
    await createNotification({
      recipientId: "user_1",
      actorId: "user_1",
      type: "LIKE",
      postId: "post_1",
    });

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("creates a notification for another user when none exists", async () => {
    mockFindFirst.mockResolvedValue(null);
    mockCreate.mockResolvedValue({ id: "notif_1" });

    await createNotification({
      recipientId: "user_2",
      actorId: "user_1",
      type: "LIKE",
      postId: "post_1",
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        recipientId: "user_2",
        actorId: "user_1",
        type: "LIKE",
        postId: "post_1",
        commentId: null,
      },
    });
  });

  it("avoids duplicate LIKE notifications from the same actor on the same post", async () => {
    mockFindFirst.mockResolvedValue({ id: "existing_notif" });

    await createNotification({
      recipientId: "user_2",
      actorId: "user_1",
      type: "LIKE",
      postId: "post_1",
    });

    expect(mockCreate).not.toHaveBeenCalled();
  });
});

describe("notification read guards", () => {
  it("refuses to mark another user's notification as read", async () => {
    mockFindUnique.mockResolvedValue({
      id: "notif_other",
      recipientId: "user_2",
      readAt: null,
    });

    const result = await markNotificationRead("notif_other");
    expect(result.ok).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("marks all unread notifications scoped strictly to the signed-in user", async () => {
    mockUpdateMany.mockResolvedValue({ count: 3 });

    const result = await markAllNotificationsRead();
    expect(result).toEqual({ ok: true, data: { updated: 3 } });
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { recipientId: "user_1", readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});
