import { v2 as cloudinary } from "cloudinary";

function stripWrappingQuotes(value: string | undefined): string {
  return (value ?? "").trim().replace(/^(['"])(.*)\1$/, "$2");
}

/** Returns the configured Cloudinary cloud name used for signing and URL validation. */
export function getCloudinaryCloudName(): string {
  return stripWrappingQuotes(
    process.env.CLOUDINARY_CLOUD_NAME ??
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  );
}

/** Configures the server-side Cloudinary SDK using private API credentials. */
function configureCloudinary() {
  const cloudName = getCloudinaryCloudName();
  const apiKey = stripWrappingQuotes(process.env.CLOUDINARY_API_KEY);
  const apiSecret = stripWrappingQuotes(process.env.CLOUDINARY_API_SECRET);

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are not fully configured.");
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret };
}

export interface UploadSignatureResult {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  resourceType: "image" | "video";
  signature: string;
}

/**
 * Generates a short-lived signature so the browser can upload large photos/videos
 * directly to Cloudinary without routing file bytes through our Next.js server.
 */
export function createUploadSignature(
  purpose: "post" | "avatar",
  resourceType: "image" | "video"
): UploadSignatureResult {
  const { cloudName, apiKey, apiSecret } = configureCloudinary();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = purpose === "avatar" ? "socialhub/avatars" : "socialhub/posts";

  // Sign only timestamp + folder; Cloudinary verifies these exact params on upload.
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    apiSecret
  );

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    resourceType,
    signature,
  };
}

/**
 * Best-effort cleanup when a post is deleted or an avatar is replaced.
 * Skips `seed/` demo assets and logs errors without blocking database updates.
 */
export async function destroyCloudinaryAsset(
  publicId: string | null | undefined,
  resourceType: "image" | "video" = "image"
): Promise<void> {
  if (!publicId || publicId.startsWith("seed/")) {
    return;
  }

  try {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    });
  } catch (error) {
    console.error("Cloudinary cleanup failed:", { publicId, resourceType, error });
  }
}
