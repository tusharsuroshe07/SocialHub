import { z } from "zod";
import { TIME_CAPSULE_MAX_MS, TIME_CAPSULE_MIN_MS } from "@/lib/time-capsule";
import { isAllowedCloudinaryUrl } from "@/lib/validations/cloudinary";

export const MAX_CAROUSEL_ITEMS = 10;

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

export function createMediaItemSchema(cloudName: string) {
  return z
    .object({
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

export function createPostSchema(cloudName: string) {
  const mediaItemSchema = createMediaItemSchema(cloudName);

  return z
    .object({
      caption: rawCaptionSchema
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
      mediaUrl: z.string().trim().optional(),
      mediaPublicId: z.string().trim().optional(),
      mediaType: z.enum(["IMAGE", "VIDEO"]).optional(),
      mediaItems: z
        .array(mediaItemSchema)
        .min(1, "Please upload at least one photo or video.")
        .max(
          MAX_CAROUSEL_ITEMS,
          `You can attach up to ${MAX_CAROUSEL_ITEMS} photos or videos per post.`
        )
        .optional(),
      audience: z.enum(["PUBLIC", "CLOSE_FRIENDS"]).optional(),
      unlockAt: optionalUnlockAtSchema,
      inspiredById: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
    })
    .superRefine((data, ctx) => {
      if (data.mediaItems && data.mediaItems.length > 0) return;

      // Support legacy single-media payloads cleanly.
      const single = mediaItemSchema.safeParse({
        mediaUrl: data.mediaUrl ?? "",
        mediaPublicId: data.mediaPublicId ?? "",
        mediaType: data.mediaType,
      });
      if (!single.success) {
        for (const issue of single.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: issue.message,
            path: issue.path,
          });
        }
      }
    })
    .transform((data) => {
      const items =
        data.mediaItems && data.mediaItems.length > 0
          ? data.mediaItems
          : [
              {
                mediaUrl: data.mediaUrl!,
                mediaPublicId: data.mediaPublicId!,
                mediaType: data.mediaType!,
              },
            ];
      const cover = items[0];
      return {
        caption: data.caption,
        audience: data.audience ?? "PUBLIC",
        unlockAt: data.unlockAt,
        inspiredById: data.inspiredById,
        mediaUrl: cover.mediaUrl,
        mediaPublicId: cover.mediaPublicId,
        mediaType: cover.mediaType,
        mediaItems: items,
      };
    });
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
