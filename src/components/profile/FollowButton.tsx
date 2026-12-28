"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleFollow } from "@/lib/actions/follow";

interface FollowButtonProps {
  targetUserId: string;
  initialFollowing: boolean;
  size?: "sm" | "default";
  onFollowChange?: (following: boolean, followerCount: number) => void;
}

/**
 * Optimistic Follow/Following toggle:
 * Flips the button state immediately on click, calls the Server Action in a
 * transition, and rolls back with a toast if PostgreSQL rejects the change.
 */
export function FollowButton({
  targetUserId,
  initialFollowing,
  size = "default",
  onFollowChange,
}: FollowButtonProps) {
  const [following, setFollowing] = React.useState(initialFollowing);
  const [isPending, startTransition] = React.useTransition();

  function handleClick() {
    const previous = following;
    setFollowing(!previous);

    startTransition(async () => {
      const result = await toggleFollow(targetUserId);
      if (!result.ok) {
        // Roll back optimistic state if the server action failed.
        setFollowing(previous);
        toast.error(result.error);
        return;
      }
      setFollowing(result.data.following);
      onFollowChange?.(result.data.following, result.data.followerCount);
    });
  }

  return (
    <Button
      type="button"
      size={size}
      variant={following ? "secondary" : "default"}
      disabled={isPending}
      onClick={handleClick}
    >
      {following ? "Following" : "Follow"}
    </Button>
  );
}
