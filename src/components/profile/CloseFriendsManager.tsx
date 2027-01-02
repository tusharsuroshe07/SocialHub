"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/EmptyState";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { toggleCloseFriend } from "@/lib/actions/close-friends";
import type { CloseFriendCandidate } from "@/lib/queries/close-friends";
import { cn } from "@/lib/utils";

interface CloseFriendsManagerProps {
  initialUsers: CloseFriendCandidate[];
}

/**
 * Lets a user manage who belongs to their private Close Friends list.
 * Close Friends membership is never shown to other users.
 */
export function CloseFriendsManager({ initialUsers }: CloseFriendsManagerProps) {
  const [users, setUsers] = React.useState(initialUsers);
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const selectedCount = users.filter((u) => u.isCloseFriend).length;

  async function handleToggle(target: CloseFriendCandidate) {
    if (pendingId) return;
    setPendingId(target.id);
    const previous = target.isCloseFriend;

    setUsers((prev) =>
      prev.map((u) =>
        u.id === target.id ? { ...u, isCloseFriend: !previous } : u
      )
    );

    try {
      const result = await toggleCloseFriend(target.id);
      if (!result.ok) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === target.id ? { ...u, isCloseFriend: previous } : u
          )
        );
        toast.error(result.error);
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id
            ? { ...u, isCloseFriend: result.data.isCloseFriend }
            : u
        )
      );
      toast.success(
        result.data.isCloseFriend
          ? `Added @${target.username} to Close Friends.`
          : `Removed @${target.username} from Close Friends.`
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/settings/profile"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-ml-2 h-8 gap-1.5 text-muted-foreground"
          )}
        >
          <ArrowLeft className="size-4" />
          Back to settings
        </Link>

        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold">
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Star className="size-4 fill-white" />
              </span>
              Close Friends
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Only people on this list can see posts you share with Close
              Friends. Nobody is notified when you add or remove them.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {selectedCount} selected
          </span>
        </div>
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No connections yet"
          description="Follow people or wait for followers to appear here so you can add them to your Close Friends list."
          action={
            <Link href="/search" className={buttonVariants()}>
              Find people
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {users.map((user) => (
            <li
              key={user.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <Link
                href={`/u/${user.username}`}
                className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-85"
              >
                <div
                  className={cn(
                    "rounded-full p-0.5",
                    user.isCloseFriend && "ring-2 ring-emerald-500"
                  )}
                >
                  <UserAvatar
                    src={user.image}
                    name={user.name}
                    username={user.username}
                    size="md"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {user.username}
                  </p>
                  {user.name ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {user.name}
                    </p>
                  ) : null}
                </div>
              </Link>

              <Button
                type="button"
                size="sm"
                variant={user.isCloseFriend ? "default" : "outline"}
                disabled={pendingId === user.id}
                onClick={() => void handleToggle(user)}
                className={cn(
                  "gap-1.5",
                  user.isCloseFriend &&
                    "bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                <Star
                  className={cn(
                    "size-3.5",
                    user.isCloseFriend && "fill-white"
                  )}
                />
                {user.isCloseFriend ? "Close Friend" : "Add"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
