"use client";

import Link from "next/link";
import { Bookmark, Heart, MessageCircle } from "lucide-react";
import { DeletePostButton } from "@/components/posts/DeletePostButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { formatRelativeTime } from "@/lib/format-time";
import type { PostFeedItem } from "@/lib/queries/posts";

interface PostCardProps {
  post: PostFeedItem;
  onDeleted?: (postId: string) => void;
}

/**
 * Instagram-style vertical feed card displaying author header, photo/video,
 * action bar, caption (plain escaped text), and comment count link.
 * Milestone 6 upgrades the Heart and Bookmark icons into optimistic toggles.
 */
export function PostCard({ post, onDeleted }: PostCardProps) {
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
          <DeletePostButton postId={post.id} onDeleted={onDeleted} />
        ) : null}
      </header>

      <div className="relative w-full bg-black">
        {post.mediaType === "VIDEO" ? (
          <video
            src={post.mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="max-h-[580px] w-full bg-black object-contain"
          />
        ) : (
          <Link href={`/p/${post.id}`} className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.mediaUrl}
              alt={post.caption ?? `Post by @${post.author.username}`}
              className="aspect-square max-h-[580px] w-full object-cover"
              loading="lazy"
            />
          </Link>
        )}
      </div>

      <div className="space-y-2 px-3.5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-foreground">
            <Link
              href={`/p/${post.id}`}
              aria-label="Likes"
              className="transition-opacity hover:opacity-70"
            >
              <Heart className="size-6" />
            </Link>
            <Link
              href={`/p/${post.id}`}
              aria-label="Comments"
              className="transition-opacity hover:opacity-70"
            >
              <MessageCircle className="size-6" />
            </Link>
          </div>
          <Link
            href={`/p/${post.id}`}
            aria-label="Save post"
            className="text-foreground transition-opacity hover:opacity-70"
          >
            <Bookmark className="size-6" />
          </Link>
        </div>

        <p className="text-sm font-semibold">
          {post.likeCount} {post.likeCount === 1 ? "like" : "likes"}
        </p>

        {post.caption ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            <Link
              href={`/u/${post.author.username}`}
              className="mr-1.5 font-semibold hover:opacity-80"
            >
              {post.author.username}
            </Link>
            <span>{post.caption}</span>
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
