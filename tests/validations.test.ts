import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import { commentSchema } from "@/lib/validations/comment";
import { createPostSchema } from "@/lib/validations/post";
import { profileSchema } from "@/lib/validations/profile";
import { uploadSignSchema } from "@/lib/validations/upload";

describe("auth validation", () => {
  it("normalizes username and email to lowercase on registration", () => {
    const result = registerSchema.safeParse({
      name: "  Maya Patel  ",
      username: "  Maya_Lens  ",
      email: "  Maya@Example.COM ",
      password: "Password123!",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Maya Patel");
      expect(result.data.username).toBe("maya_lens");
      expect(result.data.email).toBe("maya@example.com");
    }
  });

  it("rejects invalid usernames and short passwords", () => {
    const badUsername = registerSchema.safeParse({
      name: "Maya",
      username: "maya patel!",
      email: "maya@example.com",
      password: "Password123!",
    });
    expect(badUsername.success).toBe(false);

    const shortPassword = registerSchema.safeParse({
      name: "Maya",
      username: "maya_ok",
      email: "maya@example.com",
      password: "short",
    });
    expect(shortPassword.success).toBe(false);
  });

  it("lowercases email on login", () => {
    const result = loginSchema.safeParse({
      email: "  MAYA@Pulse.DEMO ",
      password: "Password123!",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("maya@pulse.demo");
    }
  });
});

describe("post validation (Instagram media-required)", () => {
  const schema = createPostSchema("mycloud");

  it("rejects caption-only posts with no media", () => {
    const result = schema.safeParse({
      caption: "Hello without a photo",
    });
    expect(result.success).toBe(false);
  });

  it("accepts media-only posts with no caption", () => {
    const result = schema.safeParse({
      mediaUrl: "https://res.cloudinary.com/mycloud/image/upload/v1/pulse/posts/abc.jpg",
      mediaPublicId: "pulse/posts/abc",
      mediaType: "IMAGE",
    });
    expect(result.success).toBe(true);
  });

  it("accepts valid video post with caption up to 2200 chars", () => {
    const result = schema.safeParse({
      caption: "a".repeat(2200),
      mediaUrl: "https://res.cloudinary.com/mycloud/video/upload/v1/pulse/posts/clip.mp4",
      mediaPublicId: "pulse/posts/clip",
      mediaType: "VIDEO",
    });
    expect(result.success).toBe(true);
  });

  it("rejects spoofed off-cloud mediaUrl or wrong Cloudinary cloud name", () => {
    const evilHost = schema.safeParse({
      mediaUrl: "https://evil.com/mycloud/image/upload/x.jpg",
      mediaPublicId: "pulse/posts/x",
      mediaType: "IMAGE",
    });
    expect(evilHost.success).toBe(false);

    const wrongCloud = schema.safeParse({
      mediaUrl: "https://res.cloudinary.com/othercloud/image/upload/x.jpg",
      mediaPublicId: "pulse/posts/x",
      mediaType: "IMAGE",
    });
    expect(wrongCloud.success).toBe(false);

    const mismatchedType = schema.safeParse({
      mediaUrl: "https://res.cloudinary.com/mycloud/video/upload/v1/socialhub/posts/clip.mp4",
      mediaPublicId: "socialhub/posts/clip",
      mediaType: "IMAGE",
    });
    expect(mismatchedType.success).toBe(false);
  });

  it("rejects caption longer than 2200 characters", () => {
    const result = schema.safeParse({
      caption: "a".repeat(2201),
      mediaUrl: "https://res.cloudinary.com/mycloud/image/upload/v1/pulse/posts/abc.jpg",
      mediaPublicId: "pulse/posts/abc",
      mediaType: "IMAGE",
    });
    expect(result.success).toBe(false);
  });
});

describe("comment validation", () => {
  it("rejects whitespace-only comments and >500 chars", () => {
    expect(commentSchema.safeParse({ content: "   \n\t  " }).success).toBe(false);
    expect(commentSchema.safeParse({ content: "a".repeat(501) }).success).toBe(false);
  });

  it("trims valid comments", () => {
    const result = commentSchema.safeParse({ content: "  Nice shot!  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.content).toBe("Nice shot!");
    }
  });
});

describe("profile validation", () => {
  const schema = profileSchema("mycloud");

  it("enforces bio max 150 chars and valid Cloudinary avatar URL", () => {
    expect(
      schema.safeParse({
        name: "Maya",
        username: "maya_lens",
        bio: "a".repeat(151),
      }).success
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Maya",
        username: "maya_lens",
        bio: "Photographer",
        image: "https://evil.com/avatar.png",
        imagePublicId: "pulse/avatars/1",
      }).success
    ).toBe(false);

    expect(
      schema.safeParse({
        name: "Maya",
        username: "maya_lens",
        bio: "Photographer",
        image: "https://res.cloudinary.com/mycloud/image/upload/v1/pulse/avatars/1.jpg",
        imagePublicId: "pulse/avatars/1",
      }).success
    ).toBe(true);
  });
});

describe("upload sign validation", () => {
  it("rejects video uploads for avatars", () => {
    const result = uploadSignSchema.safeParse({
      purpose: "avatar",
      resourceType: "video",
    });
    expect(result.success).toBe(false);
  });

  it("allows image avatars and image/video posts", () => {
    expect(
      uploadSignSchema.safeParse({ purpose: "avatar", resourceType: "image" }).success
    ).toBe(true);
    expect(
      uploadSignSchema.safeParse({ purpose: "post", resourceType: "image" }).success
    ).toBe(true);
    expect(
      uploadSignSchema.safeParse({ purpose: "post", resourceType: "video" }).success
    ).toBe(true);
  });
});
