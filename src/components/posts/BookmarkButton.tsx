"use client";

import * as React from "react";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { toggleBookmark } from "@/lib/actions/bookmarks";
import { cn } from "@/lib/utils";

interface BookmarkButtonProps {
  postId: string;
  initialBookmarked: boolean;
}

/**
 * Optimistic save/bookmark button: stores posts privately for the signed-in user.
 */
export function BookmarkButton({
  postId,
  initialBookmarked,
}: BookmarkButtonProps) {
  const [bookmarked, setBookmarked] = React.useState(initialBookmarked);
  const [isPending, startTransition] = React.useTransition();

  function handleClick() {
    const previous = bookmarked;
    setBookmarked(!previous);

    startTransition(async () => {
      const result = await toggleBookmark(postId);
      if (!result.ok) {
        setBookmarked(previous);
        toast.error(result.error);
        return;
      }
      setBookmarked(result.data.bookmarked);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={bookmarked ? "Remove from saved" : "Save post"}
      aria-pressed={bookmarked}
      className="transition-transform active:scale-90 hover:opacity-75 disabled:opacity-60"
    >
      <Bookmark
        className={cn(
          "size-6 transition-colors",
          bookmarked ? "fill-foreground text-foreground" : "text-foreground"
        )}
      />
    </button>
  );
}
