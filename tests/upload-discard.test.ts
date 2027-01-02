import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockPostFindFirst,
  mockPostMediaFindFirst,
  mockUserFindFirst,
  mockDestroy,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockPostFindFirst: vi.fn(),
  mockPostMediaFindFirst: vi.fn(),
  mockUserFindFirst: vi.fn(),
  mockDestroy: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/cloudinary", () => ({ destroyCloudinaryAsset: mockDestroy }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    post: { findFirst: mockPostFindFirst },
    postMedia: { findFirst: mockPostMediaFindFirst },
    user: { findFirst: mockUserFindFirst },
  },
}));

import { POST } from "@/app/api/uploads/discard/route";

function makeRequest(body: unknown) {
  return new Request("http://localhost:3000/api/uploads/discard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user_1" } });
  mockPostMediaFindFirst.mockResolvedValue(null);
});

describe("POST /api/uploads/discard safety guards", () => {
  it("rejects assets outside socialhub folders", async () => {
    const res = await POST(
      makeRequest({ publicId: "other-app/secret", resourceType: "image" })
    );
    expect(res.status).toBe(403);
    expect(mockDestroy).not.toHaveBeenCalled();
  });

  it("refuses to delete an asset still referenced by a post", async () => {
    mockPostFindFirst.mockResolvedValue({ id: "post_1" });
    mockUserFindFirst.mockResolvedValue(null);

    const res = await POST(
      makeRequest({ publicId: "socialhub/posts/live", resourceType: "image" })
    );
    expect(res.status).toBe(409);
    expect(mockDestroy).not.toHaveBeenCalled();
  });

  it("deletes unreferenced socialhub temp uploads", async () => {
    mockPostFindFirst.mockResolvedValue(null);
    mockUserFindFirst.mockResolvedValue(null);

    const res = await POST(
      makeRequest({ publicId: "socialhub/posts/temp123", resourceType: "video" })
    );
    expect(res.status).toBe(200);
    expect(mockDestroy).toHaveBeenCalledWith("socialhub/posts/temp123", "video");
  });
});
