"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PostCard } from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import type { PaginatedResult, PostFeedItem } from "@/lib/queries/posts";

interface FeedListProps {
  initialItems: PostFeedItem[];
  initialNextCursor: string | null;
}

const FEED_POLL_INTERVAL_MS = 30_000;

/**
 * Renders the Home Following feed starting with server-fetched posts
 * (zero initial client waterfall), checks for newer posts while the tab is
 * active, supports manual refresh + "New posts" pill, and appends more via
 * cursor pagination.
 */
export function FeedList({ initialItems, initialNextCursor }: FeedListProps) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [nextCursor, setNextCursor] = React.useState(initialNextCursor);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [hasNewPosts, setHasNewPosts] = React.useState(false);

  // Track current post IDs in a ref so background polling never resets its interval.
  const itemIdsRef = React.useRef<Set<string>>(
    new Set(initialItems.map((item) => item.id))
  );
  React.useEffect(() => {
    itemIdsRef.current = new Set(items.map((item) => item.id));
  }, [items]);

  const checkForNewPosts = React.useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const res = await fetch("/api/posts?scope=following&limit=1", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const page = (await res.json()) as PaginatedResult<PostFeedItem>;
      const latest = page.items[0];
      if (latest && !itemIdsRef.current.has(latest.id)) {
        setHasNewPosts(true);
      }
    } catch {
      // Background feed checks stay silent on transient network issues.
    }
  }, []);

  React.useEffect(() => {
    const intervalId = window.setInterval(() => {
      void checkForNewPosts();
    }, FEED_POLL_INTERVAL_MS);

    function handleFocus() {
      void checkForNewPosts();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void checkForNewPosts();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [checkForNewPosts]);

  async function handleRefresh(scrollToTop = false) {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/posts?scope=following&limit=10", {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Could not refresh feed.");
      }
      const page = (await res.json()) as PaginatedResult<PostFeedItem>;
      const foundNew = page.items.some((p) => !itemIdsRef.current.has(p.id));

      setItems(page.items);
      setNextCursor(page.nextCursor);
      setHasNewPosts(false);
      router.refresh();

      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      toast.success(foundNew ? "Feed updated." : "You're all caught up.");
    } catch {
      toast.error("Could not refresh feed. Please try again.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/posts?scope=following&cursor=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) {
        throw new Error("Could not load more posts.");
      }
      const page = (await res.json()) as PaginatedResult<PostFeedItem>;
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const unique = page.items.filter((item) => !seen.has(item.id));
        return [...prev, ...unique];
      });
      setNextCursor(page.nextCursor);
    } catch {
      toast.error("Could not load more posts. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  function handleDeleted(postId: string) {
    setItems((prev) => prev.filter((item) => item.id !== postId));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Following
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void handleRefresh(false)}
          disabled={refreshing}
          className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <RefreshCw
            className={refreshing ? "size-3.5 animate-spin" : "size-3.5"}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {hasNewPosts ? (
        <div className="sticky top-16 z-20 flex justify-center md:top-4">
          <Button
            type="button"
            size="sm"
            onClick={() => void handleRefresh(true)}
            disabled={refreshing}
            className="gap-1.5 rounded-full shadow-md"
          >
            <ArrowUp className="size-3.5" />
            New posts available
          </Button>
        </div>
      ) : null}

      <div className="space-y-6">
        {items.map((post, index) => (
          <PostCard
            key={`${post.id}:${Number(post.isLocked)}`}
            post={post}
            priority={index === 0}
            onDeleted={handleDeleted}
          />
        ))}
      </div>

      {nextCursor ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Loading...
              </>
            ) : (
              "Load more"
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
