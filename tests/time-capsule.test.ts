import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireUser,
  mockPostFindUnique,
  mockPostFindMany,
  mockLikeFindUnique,
  mockCommentCreate,
} = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockPostFindUnique: vi.fn(),
  mockPostFindMany: vi.fn(),
  mockLikeFindUnique: vi.fn(),
  mockCommentCreate: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/privacy", () => ({
  canViewUserContent: vi.fn().mockResolvedValue(true),
  canViewPost: vi.fn().mockResolvedValue(true),
  visibleAuthorWhere: () => ({ OR: [{ isPrivate: false }] }),
  visiblePostAudienceWhere: () => ({ OR: [{ audience: "PUBLIC" }] }),
}));
vi.mock("@/lib/notifications", () => ({
  createNotification: vi.fn(),
  removeNotification: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: {
      findUnique: mockPostFindUnique,
      findMany: mockPostFindMany,
    },
    like: {
      findUnique: mockLikeFindUnique,
    },
    comment: {
      create: mockCommentCreate,
    },
  },
}));

import { createComment } from "@/lib/actions/comments";
import { toggleLike } from "@/lib/actions/likes";
import { getExploreGrid, getPostById } from "@/lib/queries/posts";
import { formatCountdown, isPostLocked } from "@/lib/time-capsule";
import { createPostSchema } from "@/lib/validations/post";

const CLOUD_NAME = "demo";
const VALID_IMAGE = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/v1/socialhub/posts/secret.jpg`;

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "viewer_1",
    username: "viewer",
    name: "Viewer",
    image: null,
  });
});

describe("time-capsule helpers", () => {
  it("detects locked vs unlocked timestamps", () => {
    const now = Date.parse("2026-12-31T10:00:00.000Z");
    expect(isPostLocked(null, now)).toBe(false);
    expect(isPostLocked("2026-12-31T09:59:59.000Z", now)).toBe(false);
    expect(isPostLocked("2026-12-31T10:00:00.000Z", now)).toBe(false);
    expect(isPostLocked("2026-12-31T10:00:01.000Z", now)).toBe(true);
  });

  it("formats countdown strings across days, hours, minutes, and unlocked state", () => {
    const now = Date.parse("2026-12-31T10:00:00.000Z");
    expect(formatCountdown("2027-01-02T13:05:00.000Z", now)).toBe("2d 3h 5m");
    expect(formatCountdown("2026-12-31T12:15:30.000Z", now)).toBe("2h 15m 30s");
    expect(formatCountdown("2026-12-31T10:04:09.000Z", now)).toBe("4m 9s");
    expect(formatCountdown("2026-12-31T09:59:00.000Z", now)).toBe("Unlocked!");
  });
});

describe("time-capsule validation", () => {
  const schema = createPostSchema(CLOUD_NAME);
  const base = {
    caption: "Secret",
    mediaUrl: VALID_IMAGE,
    mediaPublicId: "socialhub/posts/secret",
    mediaType: "IMAGE" as const,
  };

  it("allows normal posts without unlockAt and valid future unlockAt", () => {
    expect(schema.safeParse(base).success).toBe(true);
    expect(schema.safeParse({ ...base, unlockAt: "" }).success).toBe(true);

    const future = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const parsed = schema.safeParse({ ...base, unlockAt: future });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.unlockAt).toBeInstanceOf(Date);
    }
  });

  it("rejects past, too-soon, invalid, and >1 year unlock dates", () => {
    expect(
      schema.safeParse({
        ...base,
        unlockAt: new Date(Date.now() - 60_000).toISOString(),
      }).success
    ).toBe(false);

    expect(
      schema.safeParse({
        ...base,
        unlockAt: new Date(Date.now() + 10_000).toISOString(),
      }).success
    ).toBe(false);

    expect(
      schema.safeParse({
        ...base,
        unlockAt: new Date(Date.now() + 400 * 86_400_000).toISOString(),
      }).success
    ).toBe(false);

    expect(
      schema.safeParse({ ...base, unlockAt: "not-a-date" }).success
    ).toBe(false);
  });
});

describe("time-capsule server redaction & guards", () => {
  it("redacts mediaUrl and caption for non-owners on locked capsules", async () => {
    const future = new Date(Date.now() + 24 * 3_600_000);
    mockPostFindUnique.mockResolvedValueOnce({
      id: "cap_1",
      caption: "Top secret birthday note",
      mediaUrl: VALID_IMAGE,
      mediaType: "IMAGE",
      unlockAt: future,
      createdAt: new Date("2026-12-30T10:00:00.000Z"),
      authorId: "author_2",
      author: { id: "author_2", username: "maya_lens", name: "Maya", image: null },
      _count: { likes: 0, comments: 0 },
      likes: [],
      bookmarks: [],
    });

    const post = await getPostById("cap_1", "viewer_1");
    expect(post).not.toBeNull();
    expect(post?.isLocked).toBe(true);
    expect(post?.isOwner).toBe(false);
    expect(post?.mediaUrl).toBe("");
    expect(post?.caption).toBeNull();
  });

  it("keeps mediaUrl and caption visible to the owner while locked", async () => {
    const future = new Date(Date.now() + 24 * 3_600_000);
    mockPostFindUnique.mockResolvedValueOnce({
      id: "cap_1",
      caption: "My sealed note",
      mediaUrl: VALID_IMAGE,
      mediaType: "IMAGE",
      unlockAt: future,
      createdAt: new Date("2026-12-30T10:00:00.000Z"),
      authorId: "viewer_1",
      author: { id: "viewer_1", username: "viewer", name: "Viewer", image: null },
      _count: { likes: 0, comments: 0 },
      likes: [],
      bookmarks: [],
    });

    const post = await getPostById("cap_1", "viewer_1");
    expect(post?.isLocked).toBe(true);
    expect(post?.isOwner).toBe(true);
    expect(post?.mediaUrl).toBe(VALID_IMAGE);
    expect(post?.caption).toBe("My sealed note");
  });

  it("reveals unlocked capsules in explore grid and redacts locked ones for non-owners", async () => {
    const future = new Date(Date.now() + 3_600_000);
    const past = new Date(Date.now() - 3_600_000);

    mockPostFindMany.mockResolvedValueOnce([
      {
        id: "locked_other",
        authorId: "other",
        mediaUrl: VALID_IMAGE,
        mediaType: "IMAGE",
        caption: "Hidden",
        unlockAt: future,
        createdAt: new Date("2026-12-31T08:00:00.000Z"),
        _count: { likes: 0, comments: 0 },
      },
      {
        id: "unlocked_other",
        authorId: "other",
        mediaUrl: VALID_IMAGE,
        mediaType: "IMAGE",
        caption: "Now visible!",
        unlockAt: past,
        createdAt: new Date("2026-12-30T08:00:00.000Z"),
        _count: { likes: 2, comments: 1 },
      },
    ]);

    const grid = await getExploreGrid({ viewerId: "viewer_1", limit: 18 });
    expect(grid.items[0].isLocked).toBe(true);
    expect(grid.items[0].mediaUrl).toBe("");
    expect(grid.items[0].caption).toBeNull();
    expect(grid.items[1].isLocked).toBe(false);
    expect(grid.items[1].mediaUrl).toBe(VALID_IMAGE);
    expect(grid.items[1].caption).toBe("Now visible!");
  });

  it("blocks likes and comments from non-owners on locked capsules", async () => {
    const future = new Date(Date.now() + 3_600_000);
    mockPostFindUnique
      .mockResolvedValueOnce({ id: "cap_1", authorId: "other", unlockAt: future })
      .mockResolvedValueOnce({ id: "cap_1", authorId: "other", unlockAt: future });

    const likeRes = await toggleLike("cap_1");
    expect(likeRes.ok).toBe(false);
    expect(mockLikeFindUnique).not.toHaveBeenCalled();

    const commentRes = await createComment("cap_1", { content: "Sneaky comment" });
    expect(commentRes.ok).toBe(false);
    expect(mockCommentCreate).not.toHaveBeenCalled();
  });
});
