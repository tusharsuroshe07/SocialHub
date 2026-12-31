const CLOUDINARY_HOST = "res.cloudinary.com";

function injectTransform(
  url: string,
  segment: "/image/upload/" | "/video/upload/",
  transform: string
): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== CLOUDINARY_HOST) {
    return null;
  }
  const index = url.indexOf(segment);
  if (index === -1) return null;

  const afterUpload = index + segment.length;
  // Avoid duplicating transforms if the URL already includes one before `v<num>/`.
  const rest = url.slice(afterUpload);
  if (rest.startsWith(`${transform}/`)) {
    return url;
  }
  return `${url.slice(0, afterUpload)}${transform}/${rest}`;
}

/** Optimized feed/detail photo URL (`f_auto,q_auto,w_1080,c_limit`). */
export function getFeedImageUrl(url: string): string {
  return injectTransform(url, "/image/upload/", "f_auto,q_auto,w_1080,c_limit") ?? url;
}

/** Optimized square thumbnail URL for 3-column grids (`f_auto,q_auto,w_480,h_480,c_fill`). */
export function getGridImageUrl(url: string): string {
  return injectTransform(url, "/image/upload/", "f_auto,q_auto,w_480,h_480,c_fill") ?? url;
}

/**
 * Generates a lightweight frame-0 image poster URL for a Cloudinary video
 * so grids don't have to preload video metadata across 18 tiles at once.
 */
export function getVideoPosterUrl(
  url: string,
  variant: "grid" | "feed" = "grid"
): string | null {
  const transform =
    variant === "grid"
      ? "so_0,f_auto,q_auto,w_480,h_480,c_fill"
      : "so_0,f_auto,q_auto,w_1080,c_limit";

  const transformed = injectTransform(url, "/video/upload/", transform);
  if (!transformed) return null;

  // Replace trailing video extension (preserving any query string/hash if present).
  return transformed.replace(/\.(mp4|webm|mov|m4v|ogv)(?=[?#]|$)/i, ".jpg");
}
