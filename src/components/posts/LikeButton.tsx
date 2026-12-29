"use client";

import * as React from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { toggleLike } from "@/lib/actions/likes";
import { cn } from "@/lib/utils";

interface LikeButtonProps {
  postId: string;
  initialLiked: boolean;
  initialCount: number;
  onChange?: (liked: boolean, likeCount: number) => void;
}

/**
 * Optimistic heart toggle button: updates UI immediately and syncs with Neon.
 * Rolls back and shows an error toast if the Server Action fails.
 */
export function LikeButton({
  postId,
  initialLiked,
  initialCount,
  onChange,
}: LikeButtonProps) {
  const [liked, setLiked] = React.useState(initialLiked);
  const [count, setCount] = React.useState(initialCount);
  const [isPending, startTransition] = React.useTransition();

  function handleClick() {
    const prevLiked = liked;
    const prevCount = count;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    setLiked(nextLiked);
    setCount(nextCount);
    onChange?.(nextLiked, nextCount);

    startTransition(async () => {
      const result = await toggleLike(postId);
      if (!result.ok) {
        setLiked(prevLiked);
        setCount(prevCount);
        onChange?.(prevLiked, prevCount);
        toast.error(result.error);
        return;
      }
      setLiked(result.data.liked);
      setCount(result.data.likeCount);
      onChange?.(result.data.liked, result.data.likeCount);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={liked ? "Unlike post" : "Like post"}
      aria-pressed={liked}
      className="transition-transform active:scale-90 hover:opacity-75 disabled:opacity-60"
    >
      <Heart
        className={cn(
          "size-6 transition-colors",
          liked ? "fill-red-500 text-red-500" : "text-foreground"
        )}
      />
    </button>
  );
}
