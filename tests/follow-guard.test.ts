import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireUser, mockUserFindUnique, mockUserFindFirst, mockUserUpdate, mockFollowFindUnique, mockFollowCreate, mockFollowDelete, mockFollowCount, mockDestroy } =
  vi.hoisted(() => ({
    mockRequireUser: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockUserFindFirst: vi.fn(),
    mockUserUpdate: vi.fn(),
    mockFollowFindUnique: vi.fn(),
    mockFollowCreate: vi.fn(),
    mockFollowDelete: vi.fn(),
    mockFollowCount: vi.fn(),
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
    user: {
      findUnique: mockUserFindUnique,
      findFirst: mockUserFindFirst,
      update: mockUserUpdate,
    },
    follow: {
      findUnique: mockFollowFindUnique,
      create: mockFollowCreate,
      delete: mockFollowDelete,
      count: mockFollowCount,
    },
  },
}));

import { toggleFollow } from "@/lib/actions/follow";
import { updateProfile } from "@/lib/actions/profile";

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "user_1",
    username: "maya_lens",
    name: "Maya",
    image: null,
  });
});

describe("toggleFollow guards", () => {
  it("rejects self-follow attempts without writing to DB", async () => {
    const result = await toggleFollow("user_1");
    expect(result.ok).toBe(false);
    expect(mockFollowCreate).not.toHaveBeenCalled();
    expect(mockFollowDelete).not.toHaveBeenCalled();
  });

  it("rejects following a non-existent user", async () => {
    mockUserFindUnique.mockResolvedValue(null);
    const result = await toggleFollow("missing_user");
    expect(result.ok).toBe(false);
    expect(mockFollowCreate).not.toHaveBeenCalled();
  });
});

describe("updateProfile guards", () => {
  it("maps duplicate username P2002 to friendly fieldErrors", async () => {
    mockUserFindUnique.mockResolvedValue({ imagePublicId: null });
    mockUserFindFirst.mockResolvedValue(null);
    mockUserUpdate.mockRejectedValue({ code: "P2002", meta: { target: ["username"] } });

    const result = await updateProfile({
      name: "Maya",
      username: "taken_name",
      bio: "hi",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors?.username?.[0]).toMatch(/already taken/i);
    }
  });
});
