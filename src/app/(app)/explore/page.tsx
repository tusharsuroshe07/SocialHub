import Link from "next/link";
import { Compass, Hash, X } from "lucide-react";
import { PostGrid } from "@/components/posts/PostGrid";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getExploreGrid, getTagGridPosts } from "@/lib/queries/posts";
import { normalizeTag } from "@/lib/rich-text";

interface ExplorePageProps {
  searchParams: Promise<{ tag?: string }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const viewer = await requireUser();
  const params = await searchParams;
  const activeTag = params.tag ? normalizeTag(params.tag) : "";

  const page = activeTag
    ? await getTagGridPosts({ tag: activeTag, viewerId: viewer.id, limit: 18 })
    : await getExploreGrid({ viewerId: viewer.id, limit: 18 });

  // Force PostGrid to remount when switching tags or when server items/counts/lock state change.
  const gridKey = [
    activeTag || "all",
    page.nextCursor ?? "end",
    ...page.items.map(
      (p) => `${p.id}:${p.likeCount}:${p.commentCount}:${Number(p.isLocked)}`
    ),
  ].join("|");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="inline-flex items-center gap-1.5 text-xl font-semibold">
            {activeTag ? (
              <>
                <Hash className="size-5" />
                {activeTag}
              </>
            ) : (
              "Explore"
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            {activeTag
              ? `Discover posts tagged with #${activeTag} on Social Hub.`
              : "Discover recent photos and videos across Social Hub."}
          </p>
        </div>

        {activeTag ? (
          <Link
            href="/explore"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <X className="mr-1 size-3.5" />
            Clear filter
          </Link>
        ) : null}
      </div>

      {page.items.length === 0 ? (
        <EmptyState
          icon={activeTag ? Hash : Compass}
          title={activeTag ? `No posts for #${activeTag} yet` : "Nothing here yet"}
          description={
            activeTag
              ? `Be the first to share a post with #${activeTag} in the caption.`
              : "Be the first to share a photo or video on Social Hub."
          }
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
          fetchUrlBase={
            activeTag
              ? `/api/posts?scope=tag&tag=${encodeURIComponent(activeTag)}`
              : "/api/posts?scope=explore"
          }
        />
      )}
    </div>
  );
}
