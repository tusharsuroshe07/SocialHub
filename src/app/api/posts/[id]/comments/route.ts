import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getPostComments } from "@/lib/queries/comments";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/posts/[id]/comments?cursor=...&limit=20
 * Protected endpoint for loading additional comments on `/p/[id]`.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const searchParams = request.nextUrl.searchParams;
  const cursor = searchParams.get("cursor");
  const rawLimit = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.floor(rawLimit) : undefined;

  const page = await getPostComments({
    postId: id,
    viewerId: session.user.id,
    cursor,
    limit,
  });
  return NextResponse.json(page);
}
