/**
 * Ensures uploaded media URLs strictly use HTTPS on `res.cloudinary.com`
 * under our configured cloud name (blocks spoofed or external URLs).
 */
export function isAllowedCloudinaryUrl(url: string, cloudName: string): boolean {
  const normalizedCloud = cloudName.trim();
  if (!normalizedCloud) return false;

  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.startsWith(`/${normalizedCloud}/`)
    );
  } catch {
    return false;
  }
}
