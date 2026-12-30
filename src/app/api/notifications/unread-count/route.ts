import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUnreadNotificationCount } from "@/lib/queries/notifications";

/**
 * GET /api/notifications/unread-count
 * Returns the signed-in user's unread notification count for the nav bell badge.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const count = await getUnreadNotificationCount(session.user.id);
  return NextResponse.json({ count });
}
