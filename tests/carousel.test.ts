import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockPostFindUnique,
  mockPostDelete,
  mockDestroy,
  mockPostMediaFindFirst,
  mockPostFindFirst,
  mockUserFindFirst,
  mockAuth,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockPostDelete: vi.fn(),
  mockDestroy: vi.fn(),
  mockPostMediaFindFirst: vi.fn(),
  mockPostFindFirst: vi.fn(),
  mockUserFindFirst: vi.fn(),
  mockAuth: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser, auth: mockAuth }));
vi.mock("@/lib/privacy", () => ({
  canViewUserContent: vi.fn().mockResolvedValue(true),
  canViewPost: vi.fn().mockResolvedValue(true),
  visibleAuthorWhere: () => ({ OR: [{ isPrivate: false }] }),
  visiblePostAudienceWhere: () => ({ OR: [{ audience: "PUBLIC" }] }),
}));
vi.mock("@/lib/cloudinary", () => ({
  getCloudinaryCloudName: () => "demo",
  destroyCloudinaryAsset: mockDestroy,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: {
      findUnique: mockPostFindUnique,
      findFirst: mockPostFindFirst,
      delete: mockPostDelete,
    },
    postMedia: { findFirst: mockPostMediaFindFirst },
    user: { findFirst: mockUserFindFirst },
  },
}));

import { POST as discardPost } from "@/app/api/uploads/discard/route";
import { deletePost } from "@/lib/actions/posts";
import { getPostById } from "@/lib/queries/posts";
import { createPostSchema, MAX_CAROUSEL_ITEMS } from "@/lib/validations/post";

const img = (name: string) => ({
  mediaUrl: `https://res.cloudinary.com/demo/image/upload/v1/socialhub/posts/${name}.jpg`,
  mediaPublicId: `socialhub/posts/${name}`,
  mediaType: "IMAGE" as const,
});

const vid = (name: string) => ({
  mediaUrl: `https://res.cloudinary.com/demo/video/upload/v1/socialhub/posts/${name}.mp4`,
  mediaPublicId: `socialhub/posts/${name}`,
  mediaType: "VIDEO" as const,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "user_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
  mockAuth.mockResolvedValue({ user: { id: "user_1" } });
});

describe("carousel validation", () => {
  const schema = createPostSchema("demo");

  it("accepts mixed image/video carousels and promotes slide 0 as cover", () => {
    const parsed = schema.safeParse({
      caption: "Weekend trip",
      mediaItems: [img("one"), vid("two"), img("three")],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.mediaUrl).toBe(img("one").mediaUrl);
      expect(parsed.data.mediaType).toBe("IMAGE");
      expect(parsed.data.mediaItems).toHaveLength(3);
    }
  });

  it("rejects empty arrays, >10 slides, and spoofed URLs in slide 2+", () => {
    expect(schema.safeParse({ mediaItems: [] }).success).toBe(false);
    expect(
      schema.safeParse({
        mediaItems: Array.from({ length: MAX_CAROUSEL_ITEMS + 1 }, (_, i) =>
          img(`p${i}`)
        ),
      }).success
    ).toBe(false);
    expect(
      schema.safeParse({
        mediaItems: [
          img("ok"),
          {
            mediaUrl: "https://evil.example/fake.jpg",
            mediaPublicId: "socialhub/posts/fake",
            mediaType: "IMAGE",
          },
        ],
      }).success
    ).toBe(false);
  });
});

describe("carousel cleanup & discard protection", () => {
  it("destroys every unique Cloudinary slide when deleting a carousel post", async () => {
    mockPostFindUnique.mockResolvedValueOnce({
      id: "post_car",
      authorId: "user_1",
      mediaPublicId: "socialhub/posts/one",
      mediaType: "IMAGE",
      mediaItems: [
        { publicId: "socialhub/posts/one", mediaType: "IMAGE" },
        { publicId: "socialhub/posts/two", mediaType: "VIDEO" },
      ],
    });
    mockPostDelete.mockResolvedValueOnce({ id: "post_car" });

    const res = await deletePost("post_car");
    expect(res).toEqual({ ok: true, data: { id: "post_car" } });
    expect(mockDestroy).toHaveBeenCalledTimes(2);
    expect(mockDestroy).toHaveBeenCalledWith("socialhub/posts/one", "image");
    expect(mockDestroy).toHaveBeenCalledWith("socialhub/posts/two", "video");
  });

  it("refuses to discard a carousel slide referenced in PostMedia", async () => {
    mockPostFindFirst.mockResolvedValueOnce(null);
    mockPostMediaFindFirst.mockResolvedValueOnce({ id: "pm_2" });
    mockUserFindFirst.mockResolvedValueOnce(null);

    const res = await discardPost(
      new Request("http://localhost:3000/api/uploads/discard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId: "socialhub/posts/slide2",
          resourceType: "image",
        }),
      })
    );
    expect(res.status).toBe(409);
    expect(mockDestroy).not.toHaveBeenCalled();
  });
});

describe("carousel queries & Time-Capsule redaction", () => {
  it("redacts mediaItems to [] for non-owners on locked capsules and falls back for legacy posts", async () => {
    mockPostFindUnique
      .mockResolvedValueOnce({
        id: "cap_car",
        caption: "Secret trip",
        mediaUrl: img("one").mediaUrl,
        mediaType: "IMAGE",
        unlockAt: new Date(Date.now() + 3_600_000),
        createdAt: new Date("2027-01-01T10:00:00.000Z"),
        authorId: "other",
        author: { id: "other", username: "arjun", name: "Arjun", image: null },
        mediaItems: [
          { url: img("one").mediaUrl, mediaType: "IMAGE" },
          { url: img("two").mediaUrl, mediaType: "IMAGE" },
        ],
        _count: { likes: 0, comments: 0 },
        likes: [],
        bookmarks: [],
      })
      .mockResolvedValueOnce({
        id: "legacy_post",
        caption: "Single photo",
        mediaUrl: img("legacy").mediaUrl,
        mediaType: "IMAGE",
        unlockAt: null,
        createdAt: new Date("2026-12-28T10:00:00.000Z"),
        authorId: "user_1",
        author: { id: "user_1", username: "maya_lens", name: "Maya", image: null },
        mediaItems: [],
        _count: { likes: 1, comments: 0 },
        likes: [],
        bookmarks: [],
      });

    const locked = await getPostById("cap_car", "user_1");
    expect(locked?.mediaItems).toEqual([]);
    expect(locked?.mediaUrl).toBe("");

    const legacy = await getPostById("legacy_post", "user_1");
    expect(legacy?.mediaItems).toEqual([
      { url: img("legacy").mediaUrl, mediaType: "IMAGE" },
    ]);
  });
});
