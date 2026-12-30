import { beforeEach, describe, expect, it, vi } from "vitest";

const { findManyMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    follow: {
      findMany: findManyMock,
    },
  },
}));

import { getUserConnections } from "@/lib/queries/users";

describe("getUserConnections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps followers with isFollowing/isSelf and never selects email or passwordHash", async () => {
    const t1 = new Date("2026-12-30T10:00:00.000Z");
    const t2 = new Date("2026-12-29T10:00:00.000Z");

    findManyMock.mockResolvedValueOnce([
      {
        createdAt: t1,
        followerId: "user_viewer",
        follower: {
          id: "user_viewer",
          username: "maya_lens",
          name: "Maya",
          image: null,
          bio: "Photos",
          followers: [],
        },
      },
      {
        createdAt: t2,
        followerId: "user_bob",
        follower: {
          id: "user_bob",
          username: "bob_travels",
          name: "Bob",
          image: "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
          bio: null,
          followers: [{ followerId: "user_viewer" }],
        },
      },
    ]);

    const result = await getUserConnections({
      userId: "user_target",
      type: "followers",
      viewerId: "user_viewer",
      limit: 20,
    });

    expect(findManyMock).toHaveBeenCalledTimes(1);
    const callArg = findManyMock.mock.calls[0][0];
    expect(callArg.where.followingId).toBe("user_target");
    expect(callArg.select.follower.select).not.toHaveProperty("email");
    expect(callArg.select.follower.select).not.toHaveProperty("passwordHash");

    expect(result.nextCursor).toBeNull();
    expect(result.items).toEqual([
      {
        id: "user_viewer",
        username: "maya_lens",
        name: "Maya",
        image: null,
        bio: "Photos",
        isFollowing: false,
        isSelf: true,
      },
      {
        id: "user_bob",
        username: "bob_travels",
        name: "Bob",
        image: "https://res.cloudinary.com/demo/image/upload/v1/a.jpg",
        bio: null,
        isFollowing: true,
        isSelf: false,
      },
    ]);
  });

  it("paginates following lists using composite (createdAt, followingId) cursor", async () => {
    const t1 = new Date("2026-12-30T10:00:00.000Z");
    const t2 = new Date("2026-12-29T10:00:00.000Z");

    findManyMock.mockResolvedValueOnce([
      {
        createdAt: t1,
        followingId: "u1",
        following: {
          id: "u1",
          username: "first",
          name: "First",
          image: null,
          bio: null,
          followers: [{ followerId: "user_viewer" }],
        },
      },
      {
        createdAt: t2,
        followingId: "u2",
        following: {
          id: "u2",
          username: "second",
          name: "Second",
          image: null,
          bio: null,
          followers: [],
        },
      },
    ]);

    const result = await getUserConnections({
      userId: "user_viewer",
      type: "following",
      viewerId: "user_viewer",
      limit: 1,
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe("u1");
    expect(result.nextCursor).toBe(`${t1.toISOString()}__u1`);
  });

  it("passes decoded cursor filters to Prisma when fetching the next page", async () => {
    const cursorDate = "2026-12-28T09:00:00.000Z";
    findManyMock.mockResolvedValueOnce([]);

    await getUserConnections({
      userId: "user_target",
      type: "following",
      viewerId: "user_viewer",
      cursor: `${cursorDate}__u9`,
      limit: 20,
    });

    const callArg = findManyMock.mock.calls[0][0];
    expect(callArg.where.OR).toEqual([
      { createdAt: { lt: new Date(cursorDate) } },
      { createdAt: new Date(cursorDate), followingId: { lt: "u9" } },
    ]);
  });
});
