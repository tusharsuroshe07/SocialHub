import Link from "next/link";
import { Compass } from "lucide-react";
import { PostGrid } from "@/components/posts/PostGrid";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getExploreGrid } from "@/lib/queries/posts";

export default async function ExplorePage() {
  const viewer = await requireUser();
  const page = await getExploreGrid({ viewerId: viewer.id, limit: 18 });
  // Force PostGrid to remount when server items, counts, lock state, or cursor change.
  const gridKey = [
    page.nextCursor ?? "end",
    ...page.items.map(
      (p) => `${p.id}:${p.likeCount}:${p.commentCount}:${Number(p.isLocked)}`
    ),
  ].join("|");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Explore</h1>
        <p className="text-sm text-muted-foreground">
          Discover recent photos and videos across Social Hub.
        </p>
      </div>

      {page.items.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="Nothing here yet"
          description="Be the first to share a photo or video on Social Hub."
          action={
            <Link href="/create" className={buttonVariants()}>
              Create post
            </Link>
          }
        />
      ) : (
        <PostGrid
          key={gridKey}
          initialItems={page.items}
          initialNextCursor={page.nextCursor}
          fetchUrlBase="/api/posts?scope=explore"
        />
      )}
    </div>
  );
}
