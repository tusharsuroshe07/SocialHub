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
    const optimistic = !previous;
    setFollowing(optimistic);

    startTransition(async () => {
      const result = await toggleFollow(targetUserId);
      if (!result.ok) {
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
