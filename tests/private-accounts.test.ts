import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockUserFindUnique,
  mockFollowFindUnique,
  mockFollowCreate,
  mockFollowUpsert,
  mockFollowDelete,
  mockFollowCount,
  mockRequestFindUnique,
  mockRequestUpsert,
  mockRequestDelete,
  mockPostFindUnique,
  mockPostFindMany,
  mockCreateNotification,
  mockRemoveNotification,
  mockTransaction,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockFollowFindUnique: vi.fn(),
  mockFollowCreate: vi.fn(),
  mockFollowUpsert: vi.fn(),
  mockFollowDelete: vi.fn(),
  mockFollowCount: vi.fn(),
  mockRequestFindUnique: vi.fn(),
  mockRequestUpsert: vi.fn(),
  mockRequestDelete: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockPostFindMany: vi.fn(),
  mockCreateNotification: vi.fn(),
  mockRemoveNotification: vi.fn(),
  mockTransaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/notifications", () => ({
  createNotification: mockCreateNotification,
  removeNotification: mockRemoveNotification,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    follow: {
      findUnique: mockFollowFindUnique,
      create: mockFollowCreate,
      upsert: mockFollowUpsert,
      delete: mockFollowDelete,
      count: mockFollowCount,
    },
    followRequest: {
      findUnique: mockRequestFindUnique,
      upsert: mockRequestUpsert,
      delete: mockRequestDelete,
    },
    post: {
      findUnique: mockPostFindUnique,
      findMany: mockPostFindMany,
    },
    $transaction: mockTransaction,
  },
}));

import { respondToFollowRequest, toggleFollow } from "@/lib/actions/follow";
import { getPostById, getUserGridPosts } from "@/lib/queries/posts";

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "viewer_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
  mockFollowCount.mockResolvedValue(4);
});

describe("private account follow requests", () => {
  it("creates a PENDING FollowRequest and FOLLOW_REQUEST notification instead of Follow", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      id: "private_2",
      username: "secret_user",
      isPrivate: true,
    });
    mockFollowFindUnique.mockResolvedValueOnce(null);
    mockRequestFindUnique.mockResolvedValueOnce(null);

    const res = await toggleFollow("private_2");
    expect(res).toEqual({
      ok: true,
      data: { following: false, requested: true, followerCount: 4 },
    });
    expect(mockFollowCreate).not.toHaveBeenCalled();
    expect(mockRequestUpsert).toHaveBeenCalledTimes(1);
    expect(mockCreateNotification).toHaveBeenCalledWith({
      recipientId: "private_2",
      actorId: "viewer_1",
      type: "FOLLOW_REQUEST",
    });
  });

  it("cancels a pending follow request when toggled again", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      id: "private_2",
      username: "secret_user",
      isPrivate: true,
    });
    mockFollowFindUnique.mockResolvedValueOnce(null);
    mockRequestFindUnique.mockResolvedValueOnce({ id: "req_1", status: "PENDING" });

    const res = await toggleFollow("private_2");
    expect(res).toEqual({
      ok: true,
      data: { following: false, requested: false, followerCount: 4 },
    });
    expect(mockRequestDelete).toHaveBeenCalledWith({ where: { id: "req_1" } });
    expect(mockRemoveNotification).toHaveBeenCalledWith({
      recipientId: "private_2",
      actorId: "viewer_1",
      type: "FOLLOW_REQUEST",
    });
  });

  it("accepts a pending request atomically into a Follow row", async () => {
    mockRequestFindUnique.mockResolvedValueOnce({
      id: "req_1",
      status: "PENDING",
      from: { username: "arjun_travels" },
    });

    const res = await respondToFollowRequest("requester_9", "ACCEPT");
    expect(res).toEqual({ ok: true, data: { status: "ACCEPTED" } });
    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(mockFollowUpsert).toHaveBeenCalledTimes(1);
    expect(mockRequestDelete).toHaveBeenCalledWith({ where: { id: "req_1" } });
  });

  it("declines a pending request without creating a Follow row", async () => {
    mockRequestFindUnique.mockResolvedValueOnce({
      id: "req_1",
      status: "PENDING",
      from: { username: "arjun_travels" },
    });

    const res = await respondToFollowRequest("requester_9", "DECLINE");
    expect(res).toEqual({ ok: true, data: { status: "DECLINED" } });
    expect(mockFollowUpsert).not.toHaveBeenCalled();
    expect(mockRequestDelete).toHaveBeenCalledWith({ where: { id: "req_1" } });
  });
});

describe("private account content protection", () => {
  it("hides a private user's grid posts from non-followers without querying posts", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      isPrivate: true,
      followers: [],
    });

    const grid = await getUserGridPosts({
      profileUserId: "private_2",
      viewerId: "viewer_1",
    });
    expect(grid).toEqual({ items: [], nextCursor: null });
    expect(mockPostFindMany).not.toHaveBeenCalled();
  });

  it("returns null from getPostById when a non-follower visits a private post", async () => {
    mockPostFindUnique.mockResolvedValueOnce({
      id: "post_priv",
      caption: "Private",
      mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/p.jpg",
      mediaType: "IMAGE",
      unlockAt: null,
      createdAt: new Date("2027-01-01T10:00:00.000Z"),
      authorId: "private_2",
      author: { id: "private_2", username: "secret", name: "Secret", image: null },
      mediaItems: [],
      _count: { likes: 0, comments: 0 },
      likes: [],
      bookmarks: [],
    });
    mockUserFindUnique.mockResolvedValueOnce({
      isPrivate: true,
      followers: [],
    });

    const post = await getPostById("post_priv", "viewer_1");
    expect(post).toBeNull();
  });
});
