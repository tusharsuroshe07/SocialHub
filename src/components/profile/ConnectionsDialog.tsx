"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Users } from "lucide-react";
import { FollowButton } from "@/components/profile/FollowButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  ConnectionPage,
  ConnectionType,
  PublicUserCard,
} from "@/lib/queries/users";

interface ConnectionsDialogProps {
  userId: string;
  username: string;
  type: ConnectionType | null;
  onOpenChange: (open: boolean) => void;
  /** Called when the viewer toggles follow inside the list (used to sync own following count). */
  onConnectionFollowChange?: (following: boolean) => void;
}

/**
 * Instagram-style Followers / Following modal opened from the profile counts.
 * Fetches lazily when opened so initial profile page SSR stays fast.
 */
export function ConnectionsDialog({
  userId,
  username,
  type,
  onOpenChange,
  onConnectionFollowChange,
}: ConnectionsDialogProps) {
  const [items, setItems] = React.useState<PublicUserCard[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const open = type !== null;
  const title = type === "following" ? "Following" : "Followers";

  React.useEffect(() => {
    if (!type) return;

    const controller = new AbortController();
    let cancelled = false;

    async function loadInitial() {
      setLoading(true);
      setError(null);
      setItems([]);
      setNextCursor(null);

      try {
        const res = await fetch(
          `/api/users/${encodeURIComponent(userId)}/connections?type=${type}&limit=20`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error("Could not load list.");
        }
        const data = (await res.json()) as ConnectionPage;
        if (cancelled) return;
        setItems(data.items);
        setNextCursor(data.nextCursor);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setError("Could not load this list right now.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitial();

    // Cancel in-flight fetches when closing or switching between followers/following.
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [type, userId, reloadTick]);

  async function handleLoadMore() {
    if (!type || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/users/${encodeURIComponent(userId)}/connections?type=${type}&limit=20&cursor=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) {
        throw new Error("Could not load more.");
      }
      const data = (await res.json()) as ConnectionPage;
      setItems((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch {
      setError("Could not load more users. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border px-4 py-3 text-center">
          <DialogTitle className="text-center text-base font-semibold">
            {title}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : error && items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setReloadTick((n) => n + 1)}
              >
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Users className="size-8 text-muted-foreground/70" />
              <p className="text-sm font-medium">
                {type === "following"
                  ? "Not following anyone yet"
                  : "No followers yet"}
              </p>
              <p className="text-xs text-muted-foreground">
                {type === "following"
                  ? `People @${username} follows will appear here.`
                  : `People who follow @${username} will appear here.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between gap-3"
                >
                  <Link
                    href={`/u/${user.username}`}
                    onClick={() => onOpenChange(false)}
                    className="flex min-w-0 items-center gap-3 hover:opacity-85"
                  >
                    <UserAvatar
                      src={user.image}
                      name={user.name}
                      username={user.username}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold leading-tight">
                        {user.username}
                      </p>
                      {user.name ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {user.name}
                        </p>
                      ) : null}
                    </div>
                  </Link>

                  {!user.isSelf ? (
                    <FollowButton
                      targetUserId={user.id}
                      initialFollowing={user.isFollowing}
                      size="sm"
                      onFollowChange={(following) =>
                        onConnectionFollowChange?.(following)
                      }
                    />
                  ) : null}
                </div>
              ))}

              {error ? (
                <p className="text-center text-xs text-destructive">{error}</p>
              ) : null}

              {nextCursor ? (
                <div className="flex justify-center pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        Loading...
                      </>
                    ) : (
                      "Load more"
                    )}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
