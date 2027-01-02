import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { destroyCloudinaryAsset } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

const discardSchema = z.object({
  publicId: z.string().trim().min(1).max(255),
  resourceType: z.enum(["image", "video"]),
});

/**
 * POST /api/uploads/discard
 * Best-effort cleanup for freshly uploaded Cloudinary media that a user
 * replaced or removed before submitting the form.
 * Refuses to delete any asset outside Social Hub folders or still referenced in Neon.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = discardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid discard request." }, { status: 400 });
  }

  const { publicId, resourceType } = parsed.data;
  if (
    !publicId.startsWith("socialhub/posts/") &&
    !publicId.startsWith("socialhub/avatars/")
  ) {
    return NextResponse.json({ error: "Forbidden asset path." }, { status: 403 });
  }

  // Never delete an asset that is already saved on a post, carousel slide, or profile avatar.
  const [postRef, mediaRef, userRef] = await Promise.all([
    prisma.post.findFirst({ where: { mediaPublicId: publicId }, select: { id: true } }),
    prisma.postMedia.findFirst({ where: { publicId }, select: { id: true } }),
    prisma.user.findFirst({ where: { imagePublicId: publicId }, select: { id: true } }),
  ]);

  if (postRef || mediaRef || userRef) {
    return NextResponse.json({ error: "Asset is currently in use." }, { status: 409 });
  }

  await destroyCloudinaryAsset(publicId, resourceType);
  return NextResponse.json({ ok: true });
}
