"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PostCard } from "@/components/posts/PostCard";
import { Button } from "@/components/ui/button";
import type { PaginatedResult, PostFeedItem } from "@/lib/queries/posts";

interface FeedListProps {
  initialItems: PostFeedItem[];
  initialNextCursor: string | null;
}

/**
 * Renders the Home Following feed starting with server-fetched posts
 * (zero initial client waterfall) and appends more via cursor pagination.
 */
export function FeedList({ initialItems, initialNextCursor }: FeedListProps) {
  const [items, setItems] = React.useState(initialItems);
  const [nextCursor, setNextCursor] = React.useState(initialNextCursor);
  const [loadingMore, setLoadingMore] = React.useState(false);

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
      setItems((prev) => [...prev, ...page.items]);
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
    <div className="space-y-6">
      {items.map((post) => (
        <PostCard key={post.id} post={post} onDeleted={handleDeleted} />
      ))}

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
