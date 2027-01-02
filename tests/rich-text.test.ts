import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPostFindMany } = vi.hoisted(() => ({
  mockPostFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: { findMany: mockPostFindMany },
  },
}));

import { getTagGridPosts } from "@/lib/queries/posts";
import { hasHashtag, normalizeTag, tokenizeRichText } from "@/lib/rich-text";

describe("rich-text tokenizer & hashtag helpers", () => {
  it("tokenizes hashtags and mentions while preserving plain text and punctuation", () => {
    expect(tokenizeRichText("Sunset with @Maya_Lens in #Goa! (#Travel_2027)")).toEqual([
      { type: "text", value: "Sunset with " },
      { type: "mention", username: "maya_lens", raw: "@Maya_Lens" },
      { type: "text", value: " in " },
      { type: "hashtag", tag: "goa", raw: "#Goa" },
      { type: "text", value: "! (" },
      { type: "hashtag", tag: "travel_2027", raw: "#Travel_2027" },
      { type: "text", value: ")" },
    ]);
  });

  it("ignores emails, URL fragments, and too-short mentions", () => {
    expect(
      tokenizeRichText("Mail maya@pulse.demo or visit https://x.dev#top @ab")
    ).toEqual([
      {
        type: "text",
        value: "Mail maya@pulse.demo or visit https://x.dev#top @ab",
      },
    ]);
  });

  it("normalizes and matches exact hashtag boundaries", () => {
    expect(normalizeTag("#Travel_2027")).toBe("travel_2027");
    expect(normalizeTag("  Sunset  ")).toBe("sunset");
    expect(normalizeTag("bad-tag!")).toBe("");
    expect(hasHashtag("Cute #cat pic", "cat")).toBe(true);
    expect(hasHashtag("Cute #caterpillar pic", "cat")).toBe(false);
    expect(hasHashtag("See site.com#cat", "cat")).toBe(false);
  });
});

describe("getTagGridPosts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty page without querying DB for invalid tags", async () => {
    const res = await getTagGridPosts({ tag: "bad!tag" });
    expect(res).toEqual({ items: [], nextCursor: null });
    expect(mockPostFindMany).not.toHaveBeenCalled();
  });

  it("filters exact hashtag matches and excludes other users' locked capsules in the DB query", async () => {
    mockPostFindMany.mockResolvedValueOnce([
      {
        id: "post_exact",
        authorId: "u2",
        mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
        mediaType: "IMAGE",
        caption: "Morning #cat walk",
        unlockAt: null,
        createdAt: new Date("2026-12-30T10:00:00.000Z"),
        _count: { likes: 3, comments: 1 },
      },
      {
        id: "post_prefix_false_positive",
        authorId: "u2",
        mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1/b.jpg",
        mediaType: "IMAGE",
        caption: "Tiny #caterpillar leaf",
        unlockAt: null,
        createdAt: new Date("2026-12-29T10:00:00.000Z"),
        _count: { likes: 1, comments: 0 },
      },
    ]);

    const res = await getTagGridPosts({
      tag: "#CAT",
      viewerId: "viewer_1",
      limit: 18,
    });

    const where = mockPostFindMany.mock.calls[0][0].where;
    expect(where.AND[0]).toEqual({
      caption: { contains: "#cat", mode: "insensitive" },
    });
    expect(where.AND[1]).toHaveProperty("author");
    expect(where.AND[2].OR).toEqual([
      { unlockAt: null },
      { unlockAt: { lte: expect.any(Date) } },
      { authorId: "viewer_1" },
    ]);

    expect(res.items.map((i) => i.id)).toEqual(["post_exact"]);
    expect(res.nextCursor).toBeNull();
  });
});
