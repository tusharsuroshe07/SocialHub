import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { searchUsers } from "@/lib/queries/users";

/**
 * GET /api/users/search?q=<query>
 * Protected endpoint powering the debounced user search page.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = request.nextUrl.searchParams.get("q") ?? "";
  if (q.trim().length === 0) {
    return NextResponse.json({ users: [] });
  }

  const users = await searchUsers(q, session.user.id, 20);
  return NextResponse.json({ users });
}
