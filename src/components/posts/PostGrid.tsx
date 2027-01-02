"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Film, Heart, Layers, Loader2, MessageCircle, Star } from "lucide-react";
import { toast } from "sonner";
import {
  TimeCapsuleCard,
  TimeCapsuleOwnerBadge,
} from "@/components/posts/TimeCapsuleCard";
import { Button } from "@/components/ui/button";
import { getGridImageUrl, getVideoPosterUrl } from "@/lib/cloudinary-url";
import type { PaginatedResult, PostGridTile } from "@/lib/queries/posts";

interface PostGridProps {
  initialItems: PostGridTile[];
  initialNextCursor: string | null;
  fetchUrlBase: string;
}

/**
 * Reusable 3-column square Instagram grid used on `/explore` and `/u/[username]`.
 * Supports Time-Capsule lock teasers, video indicator badges, hover counts, and "Load more".
 */
export function PostGrid({
  initialItems,
  initialNextCursor,
  fetchUrlBase,
}: PostGridProps) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [nextCursor, setNextCursor] = React.useState(initialNextCursor);
  const [loadingMore, setLoadingMore] = React.useState(false);

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const separator = fetchUrlBase.includes("?") ? "&" : "?";
      const res = await fetch(
        `${fetchUrlBase}${separator}cursor=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) {
        throw new Error("Could not load more posts.");
      }
      const page = (await res.json()) as PaginatedResult<PostGridTile>;
      setItems((prev) => [...prev, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch {
      toast.error("Could not load more posts. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-1 sm:gap-2 md:gap-4">
        {items.map((tile) => (
          <Link
            key={tile.id}
            href={`/p/${tile.id}`}
            className="group relative aspect-square overflow-hidden bg-muted"
          >
            {tile.isLocked && tile.unlockAt && !tile.isOwner ? (
              <TimeCapsuleCard
                unlockAt={tile.unlockAt}
                mediaType={tile.mediaType}
                variant="grid"
                onUnlock={() => router.refresh()}
              />
            ) : (
              <>
                {tile.isLocked && tile.unlockAt && tile.isOwner ? (
                  <TimeCapsuleOwnerBadge
                    unlockAt={tile.unlockAt}
                    compact
                    onUnlock={() => router.refresh()}
                  />
                ) : tile.audience === "CLOSE_FRIENDS" ? (
                  <span
                    aria-label="Close Friends post"
                    className="absolute left-2 top-2 z-10 rounded-full bg-emerald-500 p-1 text-white shadow"
                  >
                    <Star className="size-3 fill-white" />
                  </span>
                ) : null}

                {tile.mediaType === "VIDEO" ? (
                  getVideoPosterUrl(tile.mediaUrl, "grid") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getVideoPosterUrl(tile.mediaUrl, "grid")!}
                      alt={tile.caption ?? "Video post thumbnail"}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <video
                      src={tile.mediaUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={getGridImageUrl(tile.mediaUrl)}
                    alt={tile.caption ?? "Post media"}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}

                {tile.mediaCount > 1 ? (
                  <span
                    aria-label={`Carousel with ${tile.mediaCount} items`}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                  >
                    <Layers className="size-3.5" />
                  </span>
                ) : tile.mediaType === "VIDEO" ? (
                  <span
                    aria-label="Video post"
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                  >
                    <Film className="size-3.5" />
                  </span>
                ) : null}

                <div className="absolute inset-0 flex items-center justify-center gap-4 bg-black/45 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="flex items-center gap-1">
                    <Heart className="size-4 fill-white" />
                    {tile.likeCount}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageCircle className="size-4 fill-white" />
                    {tile.commentCount}
                  </span>
                </div>
              </>
            )}
          </Link>
        ))}
      </div>

      {nextCursor ? (
        <div className="flex justify-center">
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
