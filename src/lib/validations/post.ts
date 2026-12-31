import { z } from "zod";
import { TIME_CAPSULE_MAX_MS, TIME_CAPSULE_MIN_MS } from "@/lib/time-capsule";
import { isAllowedCloudinaryUrl } from "@/lib/validations/cloudinary";

const rawCaptionSchema = z
  .string()
  .trim()
  .max(2200, "Caption must be 2,200 characters or fewer.");

const optionalUnlockAtSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    if (typeof val !== "string") return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  .superRefine((val, ctx) => {
    if (!val) return;
    const parsedMs = Date.parse(val);
    if (Number.isNaN(parsedMs)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please choose a valid unlock date and time.",
      });
      return;
    }
    const nowMs = Date.now();
    if (parsedMs < nowMs + TIME_CAPSULE_MIN_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unlock time must be at least 1 minute in the future.",
      });
      return;
    }
    if (parsedMs > nowMs + TIME_CAPSULE_MAX_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unlock time can be at most 1 year in the future.",
      });
    }
  })
  .transform((val) => (val ? new Date(val) : undefined));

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
      unlockAt: optionalUnlockAtSchema,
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
