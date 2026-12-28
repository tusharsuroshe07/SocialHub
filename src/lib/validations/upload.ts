import { z } from "zod";

export const uploadSignSchema = z
  .object({
    purpose: z.enum(["post", "avatar"]),
    resourceType: z.enum(["image", "video"]),
  })
  .refine(
    (data) => !(data.purpose === "avatar" && data.resourceType === "video"),
    {
      message: "Avatars must be images, not videos.",
      path: ["resourceType"],
    }
  );

export type UploadSignInput = z.infer<typeof uploadSignSchema>;
