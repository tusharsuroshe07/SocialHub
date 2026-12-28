import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockPostCreate,
  mockPostFindUnique,
  mockPostDelete,
  mockDestroy,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockPostCreate: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockPostDelete: vi.fn(),
  mockDestroy: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/cloudinary", () => ({
  getCloudinaryCloudName: () => "mycloud",
  destroyCloudinaryAsset: mockDestroy,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: {
      create: mockPostCreate,
      findUnique: mockPostFindUnique,
      delete: mockPostDelete,
    },
  },
}));

import { createPost, deletePost } from "@/lib/actions/posts";

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "user_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
});

describe("createPost guards", () => {
  it("rejects caption-only posts without media", async () => {
    const result = await createPost({ caption: "No image attached" });
    expect(result.ok).toBe(false);
    expect(mockPostCreate).not.toHaveBeenCalled();
  });
});

describe("deletePost ownership guards", () => {
  it("rejects deleting another user's post and skips Cloudinary cleanup", async () => {
    mockPostFindUnique.mockResolvedValue({
      id: "post_other",
      authorId: "user_2",
      mediaPublicId: "socialhub/posts/abc",
      mediaType: "IMAGE",
    });

    const result = await deletePost("post_other");
    expect(result.ok).toBe(false);
    expect(mockPostDelete).not.toHaveBeenCalled();
    expect(mockDestroy).not.toHaveBeenCalled();
  });

  it("deletes own post and cleans up the Cloudinary video asset", async () => {
    mockPostFindUnique.mockResolvedValue({
      id: "post_own",
      authorId: "user_1",
      mediaPublicId: "socialhub/posts/clip",
      mediaType: "VIDEO",
    });
    mockPostDelete.mockResolvedValue({ id: "post_own" });

    const result = await deletePost("post_own");
    expect(result).toEqual({ ok: true, data: { id: "post_own" } });
    expect(mockPostDelete).toHaveBeenCalledWith({ where: { id: "post_own" } });
    expect(mockDestroy).toHaveBeenCalledWith("socialhub/posts/clip", "video");
  });
});
