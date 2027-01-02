import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockHashtagUpsert,
  mockPostHashtagDeleteMany,
  mockPostHashtagUpsert,
  mockMentionFindMany,
  mockMentionDeleteMany,
  mockMentionCreateMany,
  mockUserFindMany,
  mockCreateNotification,
  mockRemoveNotification,
} = vi.hoisted(() => ({
  mockHashtagUpsert: vi.fn(),
  mockPostHashtagDeleteMany: vi.fn(),
  mockPostHashtagUpsert: vi.fn(),
  mockMentionFindMany: vi.fn(),
  mockMentionDeleteMany: vi.fn(),
  mockMentionCreateMany: vi.fn(),
  mockUserFindMany: vi.fn(),
  mockCreateNotification: vi.fn(),
  mockRemoveNotification: vi.fn(),
}));

vi.mock("@/lib/notifications", () => ({
  createNotification: mockCreateNotification,
  removeNotification: mockRemoveNotification,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    hashtag: { upsert: mockHashtagUpsert },
    postHashtag: {
      deleteMany: mockPostHashtagDeleteMany,
      upsert: mockPostHashtagUpsert,
    },
    mention: {
      findMany: mockMentionFindMany,
      deleteMany: mockMentionDeleteMany,
      createMany: mockMentionCreateMany,
    },
    user: { findMany: mockUserFindMany },
  },
}));

import { syncPostMentionsAndHashtags } from "@/lib/post-metadata";
import { extractHashtags, extractMentions } from "@/lib/rich-text";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("extractHashtags & extractMentions", () => {
  it("deduplicates and lowercases extracted tags and usernames", () => {
    const caption = "Hey @Maya_Lens and @maya_lens! #Film #sunset #film";
    expect(extractHashtags(caption)).toEqual(["film", "sunset"]);
    expect(extractMentions(caption)).toEqual(["maya_lens"]);
  });
});

describe("syncPostMentionsAndHashtags", () => {
  it("syncs hashtag/mention rows, skips self-mentions, and sends MENTION alerts on unlocked posts", async () => {
    mockHashtagUpsert.mockResolvedValue({ id: "tag_film" });
    mockMentionFindMany.mockResolvedValueOnce([{ mentionedUserId: "old_user" }]);
    mockUserFindMany.mockResolvedValueOnce([{ id: "user_2" }]);

    await syncPostMentionsAndHashtags({
      postId: "post_1",
      authorId: "author_1",
      caption: "Shot with @arjun_travels #Film",
      isLockedCapsule: false,
    });

    expect(mockHashtagUpsert).toHaveBeenCalledWith({
      where: { name: "film" },
      create: { name: "film" },
      update: {},
      select: { id: true },
    });
    expect(mockUserFindMany).toHaveBeenCalledWith({
      where: {
        username: { in: ["arjun_travels"] },
        id: { not: "author_1" },
      },
      select: { id: true },
    });
    expect(mockRemoveNotification).toHaveBeenCalledWith({
      recipientId: "old_user",
      actorId: "author_1",
      type: "MENTION",
      postId: "post_1",
    });
    expect(mockCreateNotification).toHaveBeenCalledWith({
      recipientId: "user_2",
      actorId: "author_1",
      type: "MENTION",
      postId: "post_1",
    });
  });

  it("suppresses MENTION notifications for locked Time-Capsule posts", async () => {
    mockMentionFindMany.mockResolvedValueOnce([]);
    mockUserFindMany.mockResolvedValueOnce([{ id: "user_2" }]);

    await syncPostMentionsAndHashtags({
      postId: "cap_1",
      authorId: "author_1",
      caption: "Secret surprise for @arjun_travels",
      isLockedCapsule: true,
    });

    expect(mockMentionCreateMany).toHaveBeenCalledTimes(1);
    expect(mockCreateNotification).not.toHaveBeenCalled();
  });
});
