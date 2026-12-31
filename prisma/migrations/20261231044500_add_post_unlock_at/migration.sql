-- Non-destructive nullable column for optional Time-Capsule posts.
ALTER TABLE "Post" ADD COLUMN "unlockAt" TIMESTAMP(3);
