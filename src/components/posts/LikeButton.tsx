"use client";

import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface LikeButtonProps {
  liked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

/** Controlled heart toggle button paired with `usePostLike`. */
export function LikeButton({ liked, disabled = false, onToggle }: LikeButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={liked ? "Unlike post" : "Like post"}
      aria-pressed={liked}
      className="cursor-pointer transition-transform active:scale-90 hover:opacity-75 disabled:opacity-60"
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
