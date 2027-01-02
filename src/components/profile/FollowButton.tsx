"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleFollow } from "@/lib/actions/follow";

interface FollowButtonProps {
  targetUserId: string;
  initialFollowing: boolean;
  initialRequested?: boolean;
  size?: "sm" | "default";
  onFollowChange?: (
    following: boolean,
    followerCount: number,
    requested: boolean
  ) => void;
}

/**
 * Optimistic Follow / Requested / Following toggle:
 * - Public accounts toggle straight between Follow and Following.
 * - Private accounts toggle between Follow and Requested until accepted.
 */
export function FollowButton({
  targetUserId,
  initialFollowing,
  initialRequested = false,
  size = "default",
  onFollowChange,
}: FollowButtonProps) {
  const [following, setFollowing] = React.useState(initialFollowing);
  const [requested, setRequested] = React.useState(initialRequested);
  const [isPending, startTransition] = React.useTransition();

  function handleClick() {
    const prevFollowing = following;
    const prevRequested = requested;

    startTransition(async () => {
      const result = await toggleFollow(targetUserId);
      if (!result.ok) {
        setFollowing(prevFollowing);
        setRequested(prevRequested);
        toast.error(result.error);
        return;
      }
      setFollowing(result.data.following);
      setRequested(result.data.requested);
      onFollowChange?.(
        result.data.following,
        result.data.followerCount,
        result.data.requested
      );
    });
  }

  const label = following ? "Following" : requested ? "Requested" : "Follow";
  const variant = following ? "secondary" : requested ? "outline" : "default";

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      disabled={isPending}
      onClick={handleClick}
    >
      {label}
    </Button>
  );
}
