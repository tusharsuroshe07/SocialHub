/**
 * Ensures uploaded media URLs strictly use HTTPS on `res.cloudinary.com`
 * under our configured cloud name (blocks spoofed or external URLs).
 * When `resourceType` is provided, also enforces `/image/upload/` vs `/video/upload/`.
 */
export function isAllowedCloudinaryUrl(
  url: string,
  cloudName: string,
  resourceType?: "image" | "video"
): boolean {
  const normalizedCloud = cloudName.trim();
  if (!normalizedCloud) return false;

  try {
    const parsed = new URL(url);
    const requiredPrefix = resourceType
      ? `/${normalizedCloud}/${resourceType}/upload/`
      : `/${normalizedCloud}/`;

    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.startsWith(requiredPrefix)
    );
  } catch {
    return false;
  }
}
