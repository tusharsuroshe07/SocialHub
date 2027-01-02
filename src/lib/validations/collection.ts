import { z } from "zod";

export const MAX_COLLECTION_NAME_LENGTH = 50;

export const collectionNameSchema = z
  .string()
  .trim()
  .min(1, "Collection name is required.")
  .max(
    MAX_COLLECTION_NAME_LENGTH,
    `Collection name must be ${MAX_COLLECTION_NAME_LENGTH} characters or fewer.`
  );

export const createCollectionSchema = z.object({
  name: collectionNameSchema,
});

export const saveToCollectionSchema = z.object({
  postId: z.string().trim().min(1, "Post ID is required."),
  collectionId: z.string().trim().min(1).nullable().optional(),
});
