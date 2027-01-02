"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AtSign, Bell, CheckCheck, Heart, Loader2, MessageCircle, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useUnreadNotifications } from "@/components/layout/UnreadNotificationsProvider";
import { EmptyState } from "@/components/shared/EmptyState";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/actions/notifications";
import { respondToFollowRequest } from "@/lib/actions/follow";
import { formatRelativeTime } from "@/lib/format-time";
import type { NotificationDTO } from "@/lib/queries/notifications";
import type { PaginatedResult } from "@/lib/queries/posts";
import { cn } from "@/lib/utils";

interface NotificationsClientProps {
  initialItems: NotificationDTO[];
  initialNextCursor: string | null;
}

function getActionCopy(type: NotificationDTO["type"]): string {
  switch (type) {
    case "LIKE":
      return "liked your post.";
    case "COMMENT":
      return "commented on your post.";
    case "FOLLOW":
      return "started following you.";
    case "FOLLOW_REQUEST":
      return "requested to follow you.";
    case "MENTION":
      return "mentioned you in a post.";
  }
}

function getTypeIcon(type: NotificationDTO["type"]) {
  switch (type) {
    case "LIKE":
      return <Heart className="size-3.5 fill-red-500 text-red-500" />;
    case "COMMENT":
      return <MessageCircle className="size-3.5 text-sky-500" />;
    case "FOLLOW":
      return <UserPlus className="size-3.5 text-violet-500" />;
    case "FOLLOW_REQUEST":
      return <UserPlus className="size-3.5 text-amber-500" />;
    case "MENTION":
      return <AtSign className="size-3.5 text-emerald-500" />;
  }
}

/**
 * Interactive notifications list:
 * - Marks individual items read on click before navigating to the post or profile
 * - Supports "Mark all as read" and cursor-based "Load more" pagination
 */
export function NotificationsClient({
  initialItems,
  initialNextCursor,
}: NotificationsClientProps) {
  const router = useRouter();
  const { refreshUnreadCount } = useUnreadNotifications();
  const [items, setItems] = React.useState(initialItems);
  const [nextCursor, setNextCursor] = React.useState(initialNextCursor);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [busyRequestId, setBusyRequestId] = React.useState<string | null>(null);
  const [markingAll, startMarkAll] = React.useTransition();

  const unreadCount = items.filter((item) => !item.readAt).length;

  async function handleFollowRequestDecision(
    item: NotificationDTO,
    decision: "ACCEPT" | "DECLINE"
  ) {
    if (busyRequestId) return;
    setBusyRequestId(item.id);
    try {
      const result = await respondToFollowRequest(item.actor.id, decision);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setItems((prev) => prev.filter((n) => n.id !== item.id));
      toast.success(
        decision === "ACCEPT"
          ? `@${item.actor.username} is now following you.`
          : "Follow request declined."
      );
      void refreshUnreadCount();
      router.refresh();
    } finally {
      setBusyRequestId(null);
    }
  }

  async function handleOpen(item: NotificationDTO) {
    const targetHref =
      item.type === "FOLLOW" || !item.post
        ? `/u/${item.actor.username}`
        : `/p/${item.post.id}`;

    if (!item.readAt) {
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, readAt: nowIso } : n))
      );
      const result = await markNotificationRead(item.id);
      if (!result.ok) {
        toast.error(result.error);
      } else {
        void refreshUnreadCount();
        router.refresh();
      }
    }

    router.push(targetHref);
  }

  function handleMarkAll() {
    if (unreadCount === 0) return;

    const previous = items;
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: nowIso })));

    startMarkAll(async () => {
      const result = await markAllNotificationsRead();
      if (!result.ok) {
        setItems(previous);
        toast.error(result.error);
        return;
      }
      toast.success("All notifications marked as read.");
      void refreshUnreadCount();
      router.refresh();
    });
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/notifications?cursor=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) {
        throw new Error("Could not load more notifications.");
      }
      const page = (await res.json()) as PaginatedResult<NotificationDTO>;
      setItems((prev) => [...prev, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch {
      toast.error("Could not load more notifications.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Likes, comments, and new followers on your account.
          </p>
        </div>

        {unreadCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={markingAll}
            onClick={handleMarkAll}
          >
            {markingAll ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : (
              <CheckCheck className="mr-1.5 size-4" />
            )}
            Mark all read
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="When someone likes your post, leaves a comment, or follows you, you'll see it here."
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {items.map((item) => {
            const isUnread = !item.readAt;
            const isFollowRequest = item.type === "FOLLOW_REQUEST";
            return (
              <li
                key={item.id}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 transition-colors",
                  isUnread && "bg-muted/35",
                  !isFollowRequest && "hover:bg-muted/60"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                >
                  <div className="relative shrink-0">
                    <UserAvatar
                      src={item.actor.image}
                      name={item.actor.name}
                      username={item.actor.username}
                      size="md"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full border border-background bg-card">
                      {getTypeIcon(item.type)}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 text-sm leading-snug">
                    <p>
                      <span className="font-semibold">{item.actor.username}</span>{" "}
                      <span className="text-foreground/90">
                        {getActionCopy(item.type)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </button>

                {isFollowRequest ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyRequestId === item.id}
                      onClick={() =>
                        void handleFollowRequestDecision(item, "ACCEPT")
                      }
                    >
                      Accept
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyRequestId === item.id}
                      onClick={() =>
                        void handleFollowRequestDecision(item, "DECLINE")
                      }
                    >
                      Decline
                    </Button>
                  </div>
                ) : item.post ? (
                  item.post.mediaType === "VIDEO" ? (
                    <video
                      src={item.post.mediaUrl}
                      muted
                      preload="metadata"
                      className="size-11 shrink-0 rounded-md bg-black object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.post.mediaUrl}
                      alt="Post thumbnail"
                      className="size-11 shrink-0 rounded-md object-cover"
                    />
                  )
                ) : null}

                {isUnread && !isFollowRequest ? (
                  <span
                    aria-label="Unread"
                    className="size-2 shrink-0 rounded-full bg-violet-500"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {nextCursor ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={loadingMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Loading...
              </>
            ) : (
              "Load more"
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
