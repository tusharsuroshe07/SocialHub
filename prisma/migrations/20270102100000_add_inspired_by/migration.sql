-- Non-destructive nullable self-relation for Inspired-by post chains.
ALTER TABLE "Post" ADD COLUMN "inspiredById" TEXT;

CREATE INDEX "Post_inspiredById_createdAt_idx" ON "Post"("inspiredById", "createdAt" DESC);

ALTER TABLE "Post" ADD CONSTRAINT "Post_inspiredById_fkey" FOREIGN KEY ("inspiredById") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;
