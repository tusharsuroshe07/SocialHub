import { describe, expect, it } from "vitest";
import {
  getFeedImageUrl,
  getGridImageUrl,
  getVideoPosterUrl,
} from "@/lib/cloudinary-url";

describe("cloudinary-url helpers", () => {
  const imageUrl =
    "https://res.cloudinary.com/demo/image/upload/v123/socialhub/posts/sample.jpg";
  const videoUrl =
    "https://res.cloudinary.com/demo/video/upload/v456/socialhub/posts/clip.mp4";

  it("injects feed and grid transforms into Cloudinary image URLs", () => {
    expect(getFeedImageUrl(imageUrl)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1080,c_limit/v123/socialhub/posts/sample.jpg"
    );
    expect(getGridImageUrl(imageUrl)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_480,h_480,c_fill/v123/socialhub/posts/sample.jpg"
    );
  });

  it("does not duplicate transforms if already present", () => {
    const once = getGridImageUrl(imageUrl);
    expect(getGridImageUrl(once)).toBe(once);
  });

  it("builds frame-0 .jpg poster URLs for Cloudinary videos", () => {
    expect(getVideoPosterUrl(videoUrl, "grid")).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto,w_480,h_480,c_fill/v456/socialhub/posts/clip.jpg"
    );
    expect(getVideoPosterUrl(videoUrl, "feed")).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto,w_1080,c_limit/v456/socialhub/posts/clip.jpg"
    );
  });

  it("leaves non-Cloudinary or empty URLs safely untouched", () => {
    const external = "https://example.com/photo.jpg";
    expect(getFeedImageUrl(external)).toBe(external);
    expect(getGridImageUrl("")).toBe("");
    expect(getVideoPosterUrl(external, "grid")).toBeNull();
    expect(getVideoPosterUrl("", "grid")).toBeNull();
  });
});
