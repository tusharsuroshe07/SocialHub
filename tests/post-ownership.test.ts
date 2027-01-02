import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockPostCreate,
  mockPostFindUnique,
  mockPostUpdate,
  mockPostDelete,
  mockDestroy,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockPostCreate: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockPostUpdate: vi.fn(),
  mockPostDelete: vi.fn(),
  mockDestroy: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/post-metadata", () => ({
  syncPostMentionsAndHashtags: vi.fn(),
}));
vi.mock("@/lib/cloudinary", () => ({
  getCloudinaryCloudName: () => "mycloud",
  destroyCloudinaryAsset: mockDestroy,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: {
      create: mockPostCreate,
      findUnique: mockPostFindUnique,
      update: mockPostUpdate,
      delete: mockPostDelete,
    },
  },
}));

import { createPost, deletePost, updatePostCaption } from "@/lib/actions/posts";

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

describe("updatePostCaption ownership & validation guards", () => {
  it("rejects editing another user's post", async () => {
    mockPostFindUnique.mockResolvedValue({
      id: "post_other",
      authorId: "user_2",
    });

    const result = await updatePostCaption({
      postId: "post_other",
      caption: "Hacked caption",
    });

    expect(result.ok).toBe(false);
    expect(mockPostUpdate).not.toHaveBeenCalled();
  });

  it("rejects captions longer than 2,200 characters", async () => {
    const result = await updatePostCaption({
      postId: "post_own",
      caption: "a".repeat(2201),
    });

    expect(result.ok).toBe(false);
    expect(mockPostFindUnique).not.toHaveBeenCalled();
    expect(mockPostUpdate).not.toHaveBeenCalled();
  });

  it("trims updates and stores blank captions as null for the owner", async () => {
    mockPostFindUnique.mockResolvedValue({
      id: "post_own",
      authorId: "user_1",
    });
    mockPostUpdate
      .mockResolvedValueOnce({ id: "post_own", caption: "Updated sunset" })
      .mockResolvedValueOnce({ id: "post_own", caption: null });

    const updated = await updatePostCaption({
      postId: "post_own",
      caption: "  Updated sunset  ",
    });
    expect(updated).toEqual({
      ok: true,
      data: { id: "post_own", caption: "Updated sunset" },
    });
    expect(mockPostUpdate).toHaveBeenNthCalledWith(1, {
      where: { id: "post_own" },
      data: { caption: "Updated sunset" },
      select: { id: true, caption: true },
    });

    const cleared = await updatePostCaption({
      postId: "post_own",
      caption: "   ",
    });
    expect(cleared).toEqual({
      ok: true,
      data: { id: "post_own", caption: null },
    });
    expect(mockPostUpdate).toHaveBeenNthCalledWith(2, {
      where: { id: "post_own" },
      data: { caption: null },
      select: { id: true, caption: true },
    });
  });
});
