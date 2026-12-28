import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { createUploadSignature } from "@/lib/cloudinary";
import { uploadSignSchema } from "@/lib/validations/upload";

/**
 * POST /api/uploads/sign
 * Returns a short-lived Cloudinary upload signature for the signed-in user.
 * Validates purpose/resourceType so video uploads are blocked for avatars.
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

  const parsed = uploadSignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid upload request." },
      { status: 400 }
    );
  }

  try {
    const signed = createUploadSignature(
      parsed.data.purpose,
      parsed.data.resourceType
    );
    return NextResponse.json(signed);
  } catch (error) {
    console.error("POST /api/uploads/sign failed:", error);
    return NextResponse.json(
      { error: "Cloudinary is not configured on the server." },
      { status: 500 }
    );
  }
}
