import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockUserFindUnique,
  mockUserFindMany,
  mockCloseFriendFindUnique,
  mockCloseFriendFindMany,
  mockCloseFriendCreate,
  mockCloseFriendDelete,
  mockMentionFindMany,
  mockMentionDeleteMany,
  mockMentionCreateMany,
  mockPostHashtagDeleteMany,
  mockCreateNotification,
  mockRemoveNotification,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockUserFindMany: vi.fn(),
  mockCloseFriendFindUnique: vi.fn(),
  mockCloseFriendFindMany: vi.fn(),
  mockCloseFriendCreate: vi.fn(),
  mockCloseFriendDelete: vi.fn(),
  mockMentionFindMany: vi.fn(),
  mockMentionDeleteMany: vi.fn(),
  mockMentionCreateMany: vi.fn(),
  mockPostHashtagDeleteMany: vi.fn(),
  mockCreateNotification: vi.fn(),
  mockRemoveNotification: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/notifications", () => ({
  createNotification: mockCreateNotification,
  removeNotification: mockRemoveNotification,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      findMany: mockUserFindMany,
    },
    closeFriend: {
      findUnique: mockCloseFriendFindUnique,
      findMany: mockCloseFriendFindMany,
      create: mockCloseFriendCreate,
      delete: mockCloseFriendDelete,
    },
    mention: {
      findMany: mockMentionFindMany,
      deleteMany: mockMentionDeleteMany,
      createMany: mockMentionCreateMany,
    },
    postHashtag: {
      deleteMany: mockPostHashtagDeleteMany,
    },
  },
}));

import { toggleCloseFriend } from "@/lib/actions/close-friends";
import { syncPostMentionsAndHashtags } from "@/lib/post-metadata";
import { canViewPost } from "@/lib/privacy";

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "owner_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
});

describe("toggleCloseFriend", () => {
  it("blocks adding yourself to Close Friends", async () => {
    const res = await toggleCloseFriend("owner_1");
    expect(res.ok).toBe(false);
    expect(mockCloseFriendCreate).not.toHaveBeenCalled();
  });

  it("adds and removes close friends cleanly", async () => {
    mockUserFindUnique.mockResolvedValue({ id: "friend_2" });
    mockCloseFriendFindUnique.mockResolvedValueOnce(null);

    const added = await toggleCloseFriend("friend_2");
    expect(added).toEqual({ ok: true, data: { isCloseFriend: true } });
    expect(mockCloseFriendCreate).toHaveBeenCalledTimes(1);

    mockCloseFriendFindUnique.mockResolvedValueOnce({ ownerId: "owner_1" });
    const removed = await toggleCloseFriend("friend_2");
    expect(removed).toEqual({ ok: true, data: { isCloseFriend: false } });
    expect(mockCloseFriendDelete).toHaveBeenCalledTimes(1);
  });
});

describe("canViewPost audience checks", () => {
  it("blocks viewers not on the author's Close Friends list", async () => {
    mockUserFindUnique.mockResolvedValueOnce({ isPrivate: false, followers: [] });
    mockCloseFriendFindUnique.mockResolvedValueOnce(null);

    const allowed = await canViewPost(
      { authorId: "owner_1", audience: "CLOSE_FRIENDS" },
      "stranger_3"
    );
    expect(allowed).toBe(false);
  });

  it("allows listed Close Friends and the author", async () => {
    expect(
      await canViewPost(
        { authorId: "owner_1", audience: "CLOSE_FRIENDS" },
        "owner_1"
      )
    ).toBe(true);

    mockUserFindUnique.mockResolvedValueOnce({ isPrivate: false, followers: [] });
    mockCloseFriendFindUnique.mockResolvedValueOnce({ ownerId: "owner_1" });

    const allowed = await canViewPost(
      { authorId: "owner_1", audience: "CLOSE_FRIENDS" },
      "friend_2"
    );
    expect(allowed).toBe(true);
  });
});

describe("Close Friends mention privacy", () => {
  it("only notifies mentioned users who are on the author's Close Friends list", async () => {
    mockMentionFindMany.mockResolvedValueOnce([]);
    mockUserFindMany.mockResolvedValueOnce([
      { id: "friend_2" },
      { id: "stranger_3" },
    ]);
    mockCloseFriendFindMany.mockResolvedValueOnce([{ friendId: "friend_2" }]);

    await syncPostMentionsAndHashtags({
      postId: "cf_post",
      authorId: "owner_1",
      caption: "Secret pic with @friend_2 and @stranger_3",
      audience: "CLOSE_FRIENDS",
    });

    expect(mockCreateNotification).toHaveBeenCalledTimes(1);
    expect(mockCreateNotification).toHaveBeenCalledWith({
      recipientId: "friend_2",
      actorId: "owner_1",
      type: "MENTION",
      postId: "cf_post",
    });
  });
});
