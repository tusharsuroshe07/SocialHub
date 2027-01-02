import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockPostFindUnique,
  mockPostCreate,
  mockCanViewPost,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockPostCreate: vi.fn(),
  mockCanViewPost: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/post-metadata", () => ({
  syncPostMentionsAndHashtags: vi.fn(),
}));
vi.mock("@/lib/cloudinary", () => ({
  getCloudinaryCloudName: () => "demo",
  destroyCloudinaryAsset: vi.fn(),
}));
vi.mock("@/lib/privacy", () => ({
  canViewPost: mockCanViewPost,
  visibleAuthorWhere: () => ({ OR: [{ isPrivate: false }] }),
  visiblePostAudienceWhere: () => ({ OR: [{ audience: "PUBLIC" }] }),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: {
      findUnique: mockPostFindUnique,
      create: mockPostCreate,
    },
  },
}));

import { createPost } from "@/lib/actions/posts";

const basePayload = {
  caption: "My take!",
  mediaItems: [
    {
      mediaUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/socialhub/posts/take.jpg",
      mediaPublicId: "socialhub/posts/take",
      mediaType: "IMAGE" as const,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "viewer_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
});

describe("createPost inspiredBy guards", () => {
  it("rejects linking to a locked Time Capsule owned by someone else", async () => {
    mockPostFindUnique.mockResolvedValueOnce({
      id: "cap_1",
      authorId: "other_2",
      audience: "PUBLIC",
      unlockAt: new Date(Date.now() + 3_600_000),
    });

    const res = await createPost({ ...basePayload, inspiredById: "cap_1" });
    expect(res.ok).toBe(false);
    expect(mockPostCreate).not.toHaveBeenCalled();
  });

  it("rejects linking to a private or Close Friends post the viewer cannot access", async () => {
    mockPostFindUnique.mockResolvedValueOnce({
      id: "priv_1",
      authorId: "other_2",
      audience: "CLOSE_FRIENDS",
      unlockAt: null,
    });
    mockCanViewPost.mockResolvedValueOnce(false);

    const res = await createPost({ ...basePayload, inspiredById: "priv_1" });
    expect(res.ok).toBe(false);
    expect(mockPostCreate).not.toHaveBeenCalled();
  });

  it("saves inspiredById when the viewer has access to the parent post", async () => {
    mockPostFindUnique.mockResolvedValueOnce({
      id: "orig_1",
      authorId: "other_2",
      audience: "PUBLIC",
      unlockAt: null,
    });
    mockCanViewPost.mockResolvedValueOnce(true);
    mockPostCreate.mockResolvedValueOnce({ id: "remix_1" });

    const res = await createPost({ ...basePayload, inspiredById: "orig_1" });
    expect(res).toEqual({ ok: true, data: { id: "remix_1" } });
    expect(mockPostCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ inspiredById: "orig_1" }),
      })
    );
  });
});
