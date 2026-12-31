"use client";

import Link from "next/link";
import { Bookmark, Camera, Grid3X3 } from "lucide-react";
import { PostGrid } from "@/components/posts/PostGrid";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PaginatedResult, PostGridTile } from "@/lib/queries/posts";

interface ProfileGridTabsProps {
  profileId: string;
  username: string;
  isOwner: boolean;
  postsPage: PaginatedResult<PostGridTile>;
  savedPage?: PaginatedResult<PostGridTile> | null;
}

/** Builds a React key that resets PostGrid when switching profiles, tabs, or fresh server data. */
function buildGridKey(prefix: string, page: PaginatedResult<PostGridTile>): string {
  return [
    prefix,
    page.nextCursor ?? "end",
    ...page.items.map(
      (p) => `${p.id}:${p.likeCount}:${p.commentCount}:${Number(p.isLocked)}`
    ),
  ].join("|");
}

/**
 * Profile grid tabs:
 * - `Posts` tab is visible to everyone.
 * - `Saved` tab is rendered AND queried ONLY when viewing your own profile.
 */
export function ProfileGridTabs({
  profileId,
  username,
  isOwner,
  postsPage,
  savedPage,
}: ProfileGridTabsProps) {
  return (
    <Tabs defaultValue="posts" className="w-full">
      <TabsList
        className={
          isOwner
            ? "mx-auto mb-6 grid w-full max-w-xs grid-cols-2"
            : "mx-auto mb-6 grid w-full max-w-[160px] grid-cols-1"
        }
      >
        <TabsTrigger value="posts" className="gap-1.5">
          <Grid3X3 className="size-4" />
          Posts
        </TabsTrigger>
        {isOwner ? (
          <TabsTrigger value="saved" className="gap-1.5">
            <Bookmark className="size-4" />
            Saved
          </TabsTrigger>
        ) : null}
      </TabsList>

      <TabsContent value="posts">
        {postsPage.items.length === 0 ? (
          <EmptyState
            icon={Camera}
            title={isOwner ? "Share your first photo" : "No posts yet"}
            description={
              isOwner
                ? "When you share photos or videos, they will appear on your profile grid."
                : `@${username} hasn't shared any posts yet.`
            }
            action={
              isOwner ? (
                <Link href="/create" className={buttonVariants()}>
                  Create post
                </Link>
              ) : undefined
            }
          />
        ) : (
          <PostGrid
            key={buildGridKey(`${profileId}:posts`, postsPage)}
            initialItems={postsPage.items}
            initialNextCursor={postsPage.nextCursor}
            fetchUrlBase={`/api/posts?scope=user&userId=${encodeURIComponent(profileId)}`}
          />
        )}
      </TabsContent>

      {isOwner ? (
        <TabsContent value="saved">
          {!savedPage || savedPage.items.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="No saved posts yet"
              description="Only you can see what you save. Tap the bookmark icon on any post to keep it here."
            />
          ) : (
            <PostGrid
              key={buildGridKey(`${profileId}:saved`, savedPage)}
              initialItems={savedPage.items}
              initialNextCursor={savedPage.nextCursor}
              fetchUrlBase="/api/posts?scope=saved"
            />
          )}
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
