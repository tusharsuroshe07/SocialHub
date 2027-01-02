import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockCollectionCreate,
  mockCollectionFindUnique,
  mockCollectionDelete,
  mockPostFindUnique,
  mockBookmarkUpsert,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockCollectionCreate: vi.fn(),
  mockCollectionFindUnique: vi.fn(),
  mockCollectionDelete: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockBookmarkUpsert: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    collection: {
      create: mockCollectionCreate,
      findUnique: mockCollectionFindUnique,
      delete: mockCollectionDelete,
    },
    post: { findUnique: mockPostFindUnique },
    bookmark: { upsert: mockBookmarkUpsert },
  },
}));

import {
  createCollection,
  deleteCollection,
  savePostToCollection,
} from "@/lib/actions/collections";

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "user_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
});

describe("Saved Collections guards", () => {
  it("validates collection names and handles duplicates cleanly", async () => {
    const empty = await createCollection({ name: "   " });
    expect(empty.ok).toBe(false);
    expect(mockCollectionCreate).not.toHaveBeenCalled();

    mockCollectionCreate.mockRejectedValueOnce({ code: "P2002" });
    const dup = await createCollection({ name: "Travel" });
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.error).toMatch(/already have/i);
    }
  });

  it("blocks deleting another user's collection", async () => {
    mockCollectionFindUnique.mockResolvedValueOnce({
      id: "col_other",
      userId: "user_2",
    });

    const res = await deleteCollection("col_other");
    expect(res.ok).toBe(false);
    expect(mockCollectionDelete).not.toHaveBeenCalled();
  });

  it("refuses saving a post into another user's collection", async () => {
    mockPostFindUnique.mockResolvedValueOnce({ id: "post_1", authorId: "user_1" });
    mockCollectionFindUnique.mockResolvedValueOnce({
      id: "col_other",
      userId: "user_2",
    });

    const res = await savePostToCollection({
      postId: "post_1",
      collectionId: "col_other",
    });
    expect(res.ok).toBe(false);
    expect(mockBookmarkUpsert).not.toHaveBeenCalled();
  });

  it("upserts a post into an owned collection board", async () => {
    mockPostFindUnique.mockResolvedValueOnce({ id: "post_1", authorId: "user_1" });
    mockCollectionFindUnique.mockResolvedValueOnce({
      id: "col_own",
      userId: "user_1",
    });
    mockBookmarkUpsert.mockResolvedValueOnce({});

    const res = await savePostToCollection({
      postId: "post_1",
      collectionId: "col_own",
    });
    expect(res).toEqual({
      ok: true,
      data: { bookmarked: true, collectionId: "col_own" },
    });
    expect(mockBookmarkUpsert).toHaveBeenCalledWith({
      where: { userId_postId: { userId: "user_1", postId: "post_1" } },
      create: { userId: "user_1", postId: "post_1", collectionId: "col_own" },
      update: { collectionId: "col_own" },
    });
  });
});
