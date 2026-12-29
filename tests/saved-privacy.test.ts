import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockBookmarkFindMany } = vi.hoisted(() => ({
  mockBookmarkFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    bookmark: {
      findMany: mockBookmarkFindMany,
    },
  },
}));

import { getSavedGridPosts } from "@/lib/queries/posts";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getSavedGridPosts privacy guard", () => {
  it("refuses to return another user's saved posts", async () => {
    const result = await getSavedGridPosts({
      profileUserId: "user_owner",
      viewerId: "user_stranger",
      limit: 18,
    });

    expect(result).toEqual({ items: [], nextCursor: null });
    expect(mockBookmarkFindMany).not.toHaveBeenCalled();
  });

  it("queries bookmarks only when viewer matches profile owner", async () => {
    mockBookmarkFindMany.mockResolvedValue([]);

    const result = await getSavedGridPosts({
      profileUserId: "user_owner",
      viewerId: "user_owner",
      limit: 18,
    });

    expect(result).toEqual({ items: [], nextCursor: null });
    expect(mockBookmarkFindMany).toHaveBeenCalledTimes(1);
  });
});
