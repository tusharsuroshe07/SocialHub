import { z } from "zod";
import { USERNAME_REGEX } from "@/lib/username";
import { isAllowedCloudinaryUrl } from "@/lib/validations/cloudinary";

export function profileSchema(cloudName: string) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Display name is required.")
        .max(50, "Display name must be 50 characters or fewer."),
      username: z
        .string()
        .trim()
        .toLowerCase()
        .regex(
          USERNAME_REGEX,
          "Username must be 3–24 characters using lowercase letters, numbers, or underscores."
        ),
      bio: z
        .string()
        .trim()
        .max(150, "Bio must be 150 characters or fewer.")
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
      image: z
        .string()
        .trim()
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
      imagePublicId: z
        .string()
        .trim()
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
      removeAvatar: z.boolean().optional(),
      isPrivate: z.boolean().optional(),
    })
    .refine(
      (data) =>
        !data.image || isAllowedCloudinaryUrl(data.image, cloudName, "image"),
      {
        message: "Avatar URL must be a valid image on your Cloudinary account.",
        path: ["image"],
      }
    );
}

export type ProfileInput = z.infer<ReturnType<typeof profileSchema>>;
