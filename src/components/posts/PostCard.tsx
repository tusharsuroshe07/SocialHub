"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { BookmarkButton } from "@/components/posts/BookmarkButton";
import { CopyLinkButton } from "@/components/posts/CopyLinkButton";
import { DeletePostButton } from "@/components/posts/DeletePostButton";
import { DoubleTapHeartFrame } from "@/components/posts/DoubleTapHeartFrame";
import { EditCaptionButton } from "@/components/posts/EditCaptionButton";
import { LikeButton } from "@/components/posts/LikeButton";
import {
  TimeCapsuleCard,
  TimeCapsuleOwnerBadge,
} from "@/components/posts/TimeCapsuleCard";
import { usePostLike } from "@/components/posts/usePostLike";
import { RichText } from "@/components/shared/RichText";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { getFeedImageUrl, getVideoPosterUrl } from "@/lib/cloudinary-url";
import { formatRelativeTime } from "@/lib/format-time";
import type { PostFeedItem } from "@/lib/queries/posts";

interface PostCardProps {
  post: PostFeedItem;
  /** Eager-load the first visible feed photo to improve Largest Contentful Paint (LCP). */
  priority?: boolean;
  onDeleted?: (postId: string) => void;
}

/**
 * Instagram-style vertical feed card displaying author header, photo/video,
 * Time-Capsule countdown teaser when locked, optimistic Like & Bookmark toggles,
 * double-tap to like, copy link, caption, and comments link.
 */
export function PostCard({ post, priority = false, onDeleted }: PostCardProps) {
  const router = useRouter();
  const [caption, setCaption] = React.useState(post.caption);
  const lockedForViewer = post.isLocked && !post.isOwner;
  const { liked, likeCount, isPending, toggle, likeOnly } = usePostLike(
    post.id,
    post.likedByMe,
    post.likeCount
  );

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <Link
          href={`/u/${post.author.username}`}
          className="flex min-w-0 items-center gap-2.5"
        >
          <UserAvatar
            src={post.author.image}
            name={post.author.name}
            username={post.author.username}
            size="sm"
          />
          <div className="min-w-0">
            <span className="truncate text-sm font-semibold hover:opacity-80">
              {post.author.username}
            </span>
            <span className="ml-2 text-xs text-muted-foreground">
              · {formatRelativeTime(post.createdAt)}
            </span>
          </div>
        </Link>

        {post.isOwner ? (
          <div className="flex items-center gap-0.5">
            <EditCaptionButton
              postId={post.id}
              initialCaption={caption}
              onUpdated={setCaption}
            />
            <DeletePostButton postId={post.id} onDeleted={onDeleted} />
          </div>
        ) : null}
      </header>

      <div className="relative w-full bg-black">
        {post.isLocked && post.unlockAt && !post.isOwner ? (
          <Link href={`/p/${post.id}`} className="block">
            <TimeCapsuleCard
              unlockAt={post.unlockAt}
              mediaType={post.mediaType}
              variant="feed"
              onUnlock={() => router.refresh()}
            />
          </Link>
        ) : (
          <>
            {post.isLocked && post.unlockAt && post.isOwner ? (
              <TimeCapsuleOwnerBadge
                unlockAt={post.unlockAt}
                onUnlock={() => router.refresh()}
              />
            ) : null}
            {post.mediaType === "VIDEO" ? (
              <video
                src={post.mediaUrl}
                poster={getVideoPosterUrl(post.mediaUrl, "feed") ?? undefined}
                controls
                playsInline
                preload="metadata"
                className="max-h-[580px] w-full bg-black object-contain"
              />
            ) : (
              <DoubleTapHeartFrame
                onDoubleTap={likeOnly}
                onSingleTap={() => router.push(`/p/${post.id}`)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getFeedImageUrl(post.mediaUrl)}
                  alt={caption ?? `Post by @${post.author.username}`}
                  className="aspect-square max-h-[580px] w-full object-cover"
                  loading={priority ? "eager" : "lazy"}
                  fetchPriority={priority ? "high" : "auto"}
                />
              </DoubleTapHeartFrame>
            )}
          </>
        )}
      </div>

      <div className="space-y-2 px-3.5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-foreground">
            <LikeButton
              liked={liked}
              disabled={isPending || lockedForViewer}
              onToggle={toggle}
            />
            <Link
              href={`/p/${post.id}`}
              aria-label="Comments"
              className="transition-opacity hover:opacity-70"
            >
              <MessageCircle className="size-6" />
            </Link>
            <CopyLinkButton postId={post.id} />
          </div>
          <BookmarkButton
            postId={post.id}
            initialBookmarked={post.bookmarkedByMe}
          />
        </div>

        <p className="text-sm font-semibold">
          {likeCount} {likeCount === 1 ? "like" : "likes"}
        </p>

        {lockedForViewer ? (
          <p className="text-sm text-muted-foreground">
            <Link
              href={`/u/${post.author.username}`}
              className="mr-1.5 font-semibold text-foreground hover:opacity-80"
            >
              {post.author.username}
            </Link>
            sealed a Time Capsule. Save it to come back when it unlocks.
          </p>
        ) : caption ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            <Link
              href={`/u/${post.author.username}`}
              className="mr-1.5 font-semibold hover:opacity-80"
            >
              {post.author.username}
            </Link>
            <RichText text={caption} />
          </p>
        ) : null}

        {post.commentCount > 0 ? (
          <Link
            href={`/p/${post.id}`}
            className="block text-sm text-muted-foreground hover:text-foreground"
          >
            View all {post.commentCount}{" "}
            {post.commentCount === 1 ? "comment" : "comments"}
          </Link>
        ) : null}
      </div>
    </article>
  );
}
