"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DeleteCommentButton } from "@/components/comments/DeleteCommentButton";
import { RichText } from "@/components/shared/RichText";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { formatRelativeTime } from "@/lib/format-time";
import type { CommentDTO } from "@/lib/queries/comments";
import type { PaginatedResult } from "@/lib/queries/posts";

interface CommentListProps {
  postId: string;
  items: CommentDTO[];
  nextCursor: string | null;
  onLoadedMore: (page: PaginatedResult<CommentDTO>) => void;
  onDeleted: (commentId: string) => void;
}

/** Displays post comments oldest-first with plain escaped text and "Load more". */
export function CommentList({
  postId,
  items,
  nextCursor,
  onLoadedMore,
  onDeleted,
}: CommentListProps) {
  const [loadingMore, setLoadingMore] = React.useState(false);

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(postId)}/comments?cursor=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) {
        throw new Error("Could not load more comments.");
      }
      const page = (await res.json()) as PaginatedResult<CommentDTO>;
      onLoadedMore(page);
    } catch {
      toast.error("Could not load more comments.");
    } finally {
      setLoadingMore(false);
    }
  }

  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No comments yet. Start the conversation.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((comment) => (
        <div key={comment.id} className="flex items-start gap-2.5 text-sm">
          <Link href={`/u/${comment.author.username}`} className="shrink-0">
            <UserAvatar
              src={comment.author.image}
              name={comment.author.name}
              username={comment.author.username}
              size="sm"
            />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-wrap break-words leading-snug">
              <Link
                href={`/u/${comment.author.username}`}
                className="mr-1.5 font-semibold hover:opacity-80"
              >
                {comment.author.username}
              </Link>
              <RichText text={comment.content} />
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatRelativeTime(comment.createdAt)}
            </p>
          </div>
          {comment.isOwner ? (
            <DeleteCommentButton commentId={comment.id} onDeleted={onDeleted} />
          ) : null}
        </div>
      ))}

      {nextCursor ? (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={loadingMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? (
              <>
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                Loading...
              </>
            ) : (
              "Load more comments"
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
