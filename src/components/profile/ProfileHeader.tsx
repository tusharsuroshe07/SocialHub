"use client";

import * as React from "react";
import Link from "next/link";
import { Settings } from "lucide-react";
import { FollowButton } from "@/components/profile/FollowButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { buttonVariants } from "@/components/ui/button";
import type { ProfileSummary } from "@/lib/queries/users";
import { cn } from "@/lib/utils";

interface ProfileHeaderProps {
  profile: ProfileSummary;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const [followersCount, setFollowersCount] = React.useState(
    profile.followersCount
  );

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
          <h1 className="text-xl font-semibold tracking-tight">
            {profile.username}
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
          <div>
            <span className="font-semibold">{followersCount}</span>{" "}
            <span className="text-muted-foreground">
              {followersCount === 1 ? "follower" : "followers"}
            </span>
          </div>
          <div>
            <span className="font-semibold">{profile.followingCount}</span>{" "}
            <span className="text-muted-foreground">following</span>
          </div>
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
    </header>
  );
}
