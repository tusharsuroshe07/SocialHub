"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Settings } from "lucide-react";
import { ConnectionsDialog } from "@/components/profile/ConnectionsDialog";
import { FollowButton } from "@/components/profile/FollowButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { buttonVariants } from "@/components/ui/button";
import type { ConnectionType, ProfileSummary } from "@/lib/queries/users";
import { cn } from "@/lib/utils";

interface ProfileHeaderProps {
  profile: ProfileSummary;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const [followersCount, setFollowersCount] = React.useState(
    profile.followersCount
  );
  const [followingCount, setFollowingCount] = React.useState(
    profile.followingCount
  );
  const [openList, setOpenList] = React.useState<ConnectionType | null>(null);

  const canBrowseConnections =
    !profile.isPrivate || profile.isOwner || profile.isFollowing;

  // Only adjust the header's following count when the owner toggles follows inside their own list.
  function handleConnectionFollowChange(following: boolean) {
    if (!profile.isOwner || openList !== "following") return;
    setFollowingCount((prev) => Math.max(0, prev + (following ? 1 : -1)));
  }

  return (
    <header className="flex flex-col gap-6 pb-8 sm:flex-row sm:items-center sm:gap-12">
      <div className="flex shrink-0 justify-center sm:justify-start">
        <UserAvatar
          src={profile.image}
          name={profile.name}
          username={profile.username}
          size="xl"
        />
      </div>

      <div className="flex-1 space-y-4 text-center sm:text-left">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
          <h1 className="inline-flex items-center gap-1.5 text-xl font-semibold tracking-tight">
            {profile.username}
            {profile.isPrivate ? (
              <Lock
                aria-label="Private account"
                className="size-4 text-muted-foreground"
              />
            ) : null}
          </h1>

          {profile.isOwner ? (
            <div className="flex items-center gap-2">
              <Link
                href="/settings/profile"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                  "inline-flex items-center gap-1.5"
                )}
              >
                <Settings className="size-3.5" />
                Edit profile
              </Link>
            </div>
          ) : (
            <FollowButton
              targetUserId={profile.id}
              initialFollowing={profile.isFollowing}
              initialRequested={profile.isRequested}
              size="sm"
              onFollowChange={(_, count) => setFollowersCount(count)}
            />
          )}
        </div>

        <div className="flex justify-center gap-6 text-sm sm:justify-start">
          <div>
            <span className="font-semibold">{profile.postsCount}</span>{" "}
            <span className="text-muted-foreground">
              {profile.postsCount === 1 ? "post" : "posts"}
            </span>
          </div>
          {canBrowseConnections ? (
            <>
              <button
                type="button"
                onClick={() => setOpenList("followers")}
                className="cursor-pointer rounded-sm transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-semibold">{followersCount}</span>{" "}
                <span className="text-muted-foreground">
                  {followersCount === 1 ? "follower" : "followers"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setOpenList("following")}
                className="cursor-pointer rounded-sm transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-semibold">{followingCount}</span>{" "}
                <span className="text-muted-foreground">following</span>
              </button>
            </>
          ) : (
            <>
              <div>
                <span className="font-semibold">{followersCount}</span>{" "}
                <span className="text-muted-foreground">
                  {followersCount === 1 ? "follower" : "followers"}
                </span>
              </div>
              <div>
                <span className="font-semibold">{followingCount}</span>{" "}
                <span className="text-muted-foreground">following</span>
              </div>
            </>
          )}
        </div>

        <div className="space-y-1 text-sm">
          {profile.name ? (
            <p className="font-semibold">{profile.name}</p>
          ) : null}
          {profile.bio ? (
            <p className="whitespace-pre-wrap break-words text-foreground/90">
              {profile.bio}
            </p>
          ) : null}
        </div>
      </div>

      <ConnectionsDialog
        userId={profile.id}
        username={profile.username}
        type={openList}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpenList(null);
        }}
        onConnectionFollowChange={handleConnectionFollowChange}
      />
    </header>
  );
}
