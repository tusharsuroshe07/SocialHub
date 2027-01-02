"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, Sparkles, Star } from "lucide-react";
import { CommentForm } from "@/components/comments/CommentForm";
import { CommentList } from "@/components/comments/CommentList";
import { BookmarkButton } from "@/components/posts/BookmarkButton";
import { CopyLinkButton } from "@/components/posts/CopyLinkButton";
import { DeletePostButton } from "@/components/posts/DeletePostButton";
import { EditCaptionButton } from "@/components/posts/EditCaptionButton";
import { LikeButton } from "@/components/posts/LikeButton";
import { PostCarousel } from "@/components/posts/PostCarousel";
import {
  TimeCapsuleCard,
  TimeCapsuleOwnerBadge,
} from "@/components/posts/TimeCapsuleCard";
import { usePostLike } from "@/components/posts/usePostLike";
import { RichText } from "@/components/shared/RichText";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { buttonVariants } from "@/components/ui/button";
import { getGridImageUrl, getVideoPosterUrl } from "@/lib/cloudinary-url";
import { formatRelativeTime } from "@/lib/format-time";
import type { CommentDTO } from "@/lib/queries/comments";
import type {
  InspirationSummary,
  PaginatedResult,
  PostFeedItem,
} from "@/lib/queries/posts";

interface PostDetailClientProps {
  post: PostFeedItem;
  initialComments: PaginatedResult<CommentDTO>;
  inspiredPosts?: InspirationSummary[];
}

/**
 * Instagram-style split desktop view for `/p/[id]`:
 * Media (or locked Time-Capsule teaser) fills the left panel; author header,
 * caption, scrollable comments, Like/Bookmark/Copy link actions, and comment
 * composer live on the right.
 */
export function PostDetailClient({
  post,
  initialComments,
  inspiredPosts = [],
}: PostDetailClientProps) {
  const router = useRouter();
  const [caption, setCaption] = React.useState(post.caption);
  const lockedForViewer = post.isLocked && !post.isOwner;
  const { liked, likeCount, isPending, toggle, likeOnly } = usePostLike(
    post.id,
    post.likedByMe,
    post.likeCount
  );
  const [comments, setComments] = React.useState(initialComments.items);
  const [nextCursor, setNextCursor] = React.useState(initialComments.nextCursor);

  function handlePostDeleted() {
    router.push(`/u/${post.author.username}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
    <article className="grid overflow-hidden rounded-xl border border-border bg-card md:min-h-[540px] md:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
      <div className="relative flex items-center justify-center bg-black">
        {post.isLocked && post.unlockAt && !post.isOwner ? (
          <TimeCapsuleCard
            unlockAt={post.unlockAt}
            mediaType={post.mediaType}
            variant="detail"
            onUnlock={() => router.refresh()}
          />
        ) : (
          <>
            {post.isLocked && post.unlockAt && post.isOwner ? (
              <TimeCapsuleOwnerBadge
                unlockAt={post.unlockAt}
                onUnlock={() => router.refresh()}
              />
            ) : null}
            <PostCarousel
              items={post.mediaItems}
              alt={caption ?? `Post by @${post.author.username}`}
              variant="detail"
              priority
              onDoubleTap={likeOnly}
            />
          </>
        )}
      </div>

      <div className="flex flex-col border-t border-border md:border-l md:border-t-0">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <Link
            href={`/u/${post.author.username}`}
            className="flex min-w-0 items-center gap-2.5"
          >
            <div
              className={
                post.audience === "CLOSE_FRIENDS"
                  ? "rounded-full p-0.5 ring-2 ring-emerald-500"
                  : undefined
              }
            >
              <UserAvatar
                src={post.author.image}
                name={post.author.name}
                username={post.author.username}
                size="sm"
              />
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold hover:opacity-80">
                {post.author.username}
              </span>
              {post.audience === "CLOSE_FRIENDS" ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <Star className="size-2.5 fill-current" />
                  Close Friends
                </span>
              ) : null}
            </div>
          </Link>
          {post.isOwner ? (
            <div className="flex items-center gap-0.5">
              <EditCaptionButton
                postId={post.id}
                initialCaption={caption}
                onUpdated={setCaption}
              />
              <DeletePostButton postId={post.id} onDeleted={handlePostDeleted} />
            </div>
          ) : null}
        </header>

        <div className="max-h-[420px] flex-1 space-y-4 overflow-y-auto px-4 py-4 md:max-h-[52vh]">
          {post.inspiredBy && !lockedForViewer ? (
            <Link
              href={`/p/${post.inspiredBy.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Sparkles className="size-3 text-amber-500" />
              Inspired by @{post.inspiredBy.authorUsername}
            </Link>
          ) : null}

          {lockedForViewer ? (
            <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
              This Time Capsule is still sealed. Its photo, caption, likes, and
              comments will unlock automatically when the countdown ends.
            </p>
          ) : caption ? (
            <div className="flex items-start gap-2.5 text-sm">
              <Link href={`/u/${post.author.username}`} className="shrink-0">
                <UserAvatar
                  src={post.author.image}
                  name={post.author.name}
                  username={post.author.username}
                  size="sm"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap break-words leading-snug">
                  <Link
                    href={`/u/${post.author.username}`}
                    className="mr-1.5 font-semibold hover:opacity-80"
                  >
                    {post.author.username}
                  </Link>
                  <RichText text={caption} />
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatRelativeTime(post.createdAt)}
                </p>
              </div>
            </div>
          ) : null}

          <CommentList
            postId={post.id}
            items={comments}
            nextCursor={nextCursor}
            onLoadedMore={(page) => {
              setComments((prev) => [...prev, ...page.items]);
              setNextCursor(page.nextCursor);
            }}
            onDeleted={(commentId) =>
              setComments((prev) => prev.filter((c) => c.id !== commentId))
            }
          />
        </div>

        <div className="space-y-1.5 border-t border-border px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <LikeButton
                liked={liked}
                disabled={isPending || lockedForViewer}
                onToggle={toggle}
              />
              <MessageCircle className="size-6 text-foreground" />
              <CopyLinkButton postId={post.id} />
              {!lockedForViewer ? (
                <Link
                  href={`/create?inspiredBy=${encodeURIComponent(post.id)}`}
                  title="Use as inspiration"
                  aria-label="Use as inspiration"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "sm",
                    className: "h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground",
                  })}
                >
                  <Sparkles className="size-3.5 text-amber-500" />
                  <span className="hidden sm:inline">Inspire</span>
                </Link>
              ) : null}
            </div>
            <BookmarkButton
              postId={post.id}
              initialBookmarked={post.bookmarkedByMe}
            />
          </div>
          <p className="text-sm font-semibold">
            {likeCount} {likeCount === 1 ? "like" : "likes"}
          </p>
          <p className="text-xs uppercase text-muted-foreground">
            {formatRelativeTime(post.createdAt)}
          </p>
        </div>

        {lockedForViewer ? (
          <div className="border-t border-border px-4 py-3 text-center text-xs text-muted-foreground">
            Comments unlock when this Time Capsule opens.
          </div>
        ) : (
          <CommentForm
            postId={post.id}
            onCreated={(comment) => setComments((prev) => [...prev, comment])}
          />
        )}
      </div>
    </article>

    {inspiredPosts.length > 0 ? (
      <section className="space-y-3">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="size-4 text-amber-500" />
          Inspired by this post
        </h2>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {inspiredPosts.map((item) => (
            <Link
              key={item.id}
              href={`/p/${item.id}`}
              className="group relative size-28 shrink-0 overflow-hidden rounded-lg border border-border bg-black"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  item.mediaType === "VIDEO"
                    ? (getVideoPosterUrl(item.mediaUrl, "grid") ?? item.mediaUrl)
                    : getGridImageUrl(item.mediaUrl)
                }
                alt={`Inspired post by @${item.authorUsername}`}
                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
              />
              <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                @{item.authorUsername}
              </span>
            </Link>
          ))}
        </div>
      </section>
    ) : null}
    </div>
  );
}
