"use client";

import * as React from "react";
import { toast } from "sonner";
import { toggleLike } from "@/lib/actions/likes";

/**
 * Shared optimistic Like state for a post so the heart button and
 * photo double-tap stay strictly in sync without duplicate network calls.
 */
export function usePostLike(
  postId: string,
  initialLiked: boolean,
  initialCount: number
) {
  const [liked, setLiked] = React.useState(initialLiked);
  const [likeCount, setLikeCount] = React.useState(initialCount);
  const [isPending, startTransition] = React.useTransition();

  function commitToggle() {
    if (isPending) return;
    const prevLiked = liked;
    const prevCount = likeCount;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    setLiked(nextLiked);
    setLikeCount(nextCount);

    startTransition(async () => {
      const result = await toggleLike(postId);
      if (!result.ok) {
        setLiked(prevLiked);
        setLikeCount(prevCount);
        toast.error(result.error);
        return;
      }
      setLiked(result.data.liked);
      setLikeCount(result.data.likeCount);
    });
  }

  /** Double-tap matches Instagram: only likes a post, never unlikes it. */
  function likeOnly() {
    if (liked || isPending) return;
    commitToggle();
  }

  return {
    liked,
    likeCount,
    isPending,
    toggle: commitToggle,
    likeOnly,
  };
}
