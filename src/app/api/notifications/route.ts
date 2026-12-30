import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getNotifications } from "@/lib/queries/notifications";

/**
 * GET /api/notifications?cursor=...&limit=20
 * Protected endpoint for loading additional notifications on `/notifications`.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const cursor = searchParams.get("cursor");
  const rawLimit = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.floor(rawLimit) : undefined;

  const page = await getNotifications({
    viewerId: session.user.id,
    cursor,
    limit,
  });
  return NextResponse.json(page);
}
