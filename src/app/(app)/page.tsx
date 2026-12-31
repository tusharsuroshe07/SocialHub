import Link from "next/link";
import { Camera } from "lucide-react";
import { SuggestedRail } from "@/components/layout/SuggestedRail";
import { FeedList } from "@/components/posts/FeedList";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getFollowingFeed } from "@/lib/queries/posts";

export default async function HomePage() {
  const viewer = await requireUser();
  const feed = await getFollowingFeed({ viewerId: viewer.id, limit: 10 });
  // Force FeedList to remount on soft navigation/refresh so useState resets to fresh server data.
  const feedKey = [
    feed.nextCursor ?? "end",
    ...feed.items.map(
      (p) =>
        `${p.id}:${p.likeCount}:${p.commentCount}:${Number(p.likedByMe)}:${Number(p.bookmarkedByMe)}:${Number(p.isLocked)}`
    ),
  ].join("|");

  return (
    <div className="flex justify-center gap-12">
      <section className="w-full max-w-[470px]">
        {feed.items.length === 0 ? (
          <EmptyState
            icon={Camera}
            title="Your feed is quiet"
            description="Follow creators or explore recent photos and videos to fill your home feed."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/explore" className={buttonVariants()}>
                  Explore posts
                </Link>
                <Link
                  href="/create"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Create post
                </Link>
              </div>
            }
          />
        ) : (
          <FeedList
            key={feedKey}
            initialItems={feed.items}
            initialNextCursor={feed.nextCursor}
          />
        )}
      </section>

      <SuggestedRail viewerId={viewer.id} />
    </div>
  );
}
