import { z } from "zod";
import { isAllowedCloudinaryUrl } from "@/lib/validations/cloudinary";

const rawCaptionSchema = z
  .string()
  .trim()
  .max(2200, "Caption must be 2,200 characters or fewer.");

export function createPostSchema(cloudName: string) {
  return z
    .object({
      caption: rawCaptionSchema
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
      mediaUrl: z
        .string()
        .trim()
        .min(1, "Please upload a photo or video.")
        .refine(
          (url) => isAllowedCloudinaryUrl(url, cloudName),
          "Invalid media URL for this Cloudinary account."
        ),
      mediaPublicId: z
        .string()
        .trim()
        .min(1, "Missing uploaded media identifier.")
        .max(255),
      mediaType: z.enum(["IMAGE", "VIDEO"]),
    })
    .refine(
      (data) =>
        isAllowedCloudinaryUrl(
          data.mediaUrl,
          cloudName,
          data.mediaType === "VIDEO" ? "video" : "image"
        ),
      {
        message: "Media URL does not match the selected media type.",
        path: ["mediaUrl"],
      }
    );
}

export const updatePostCaptionSchema = z.object({
  postId: z.string().trim().min(1, "Post ID is required."),
  // Empty/whitespace captions clear the optional caption back to null.
  caption: rawCaptionSchema
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type CreatePostInput = z.infer<ReturnType<typeof createPostSchema>>;
export type UpdatePostCaptionInput = z.infer<typeof updatePostCaptionSchema>;
