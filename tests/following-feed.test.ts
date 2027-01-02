import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPostFindMany, mockFollowFindMany } = vi.hoisted(() => ({
  mockPostFindMany: vi.fn(),
  mockFollowFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: { findMany: mockPostFindMany },
    follow: { findMany: mockFollowFindMany },
  },
}));

import { getFollowingFeed } from "@/lib/queries/posts";

describe("getFollowingFeed single-query filter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPostFindMany.mockResolvedValue([]);
  });

  it("queries posts in a single round trip without calling follow.findMany", async () => {
    const cursorIso = "2026-12-30T10:00:00.000Z";
    await getFollowingFeed({
      viewerId: "viewer_1",
      cursor: `${cursorIso}__post_9`,
      limit: 10,
    });

    expect(mockFollowFindMany).not.toHaveBeenCalled();
    expect(mockPostFindMany).toHaveBeenCalledTimes(1);

    const callArg = mockPostFindMany.mock.calls[0][0];
    expect(callArg.where.AND).toHaveLength(3);
    expect(callArg.where.AND[0]).toEqual({
      OR: [
        { authorId: "viewer_1" },
        { author: { followers: { some: { followerId: "viewer_1" } } } },
      ],
    });
    expect(callArg.where.AND[1]).toHaveProperty("OR");
    expect(callArg.where.AND[2]).toEqual({
      OR: [
        { createdAt: { lt: new Date(cursorIso) } },
        { createdAt: new Date(cursorIso), id: { lt: "post_9" } },
      ],
    });
  });
});
