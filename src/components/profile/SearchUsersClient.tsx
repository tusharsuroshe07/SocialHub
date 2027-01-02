"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Lock, Search, Users } from "lucide-react";
import { FollowButton } from "@/components/profile/FollowButton";
import { EmptyState } from "@/components/shared/EmptyState";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Input } from "@/components/ui/input";
import type { PublicUserCard } from "@/lib/queries/users";

interface SearchUsersClientProps {
  initialSuggested: PublicUserCard[];
}

/**
 * Client search view with 250ms debouncing and request cancellation (AbortController).
 * Tracks `resolvedQuery` so we show a spinner instead of flashing "No users found"
 * while a request is still debouncing or in flight.
 */
export function SearchUsersClient({ initialSuggested }: SearchUsersClientProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<PublicUserCard[]>([]);
  const [resolvedQuery, setResolvedQuery] = React.useState("");
  const [searchError, setSearchError] = React.useState<string | null>(null);

  const trimmed = query.trim();

  React.useEffect(() => {
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/users/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setResults([]);
          setSearchError("Could not search accounts right now.");
          setResolvedQuery(trimmed);
          return;
        }
        const data = (await res.json()) as { users: PublicUserCard[] };
        setSearchError(null);
        setResults(data.users);
        setResolvedQuery(trimmed);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          console.error("Search failed:", error);
          setResults([]);
          setSearchError("Could not search accounts right now.");
          setResolvedQuery(trimmed);
        }
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  const isSearching = Boolean(trimmed) && resolvedQuery !== trimmed;
  const displayedUsers = trimmed ? results : initialSuggested;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">Search</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by username or name..."
            className="pl-9"
            aria-label="Search users"
          />
          {isSearching ? (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">
          {trimmed ? "Results" : "Suggested accounts"}
        </h2>

        {isSearching ? (
          <div className="flex items-center justify-center rounded-xl border border-border px-6 py-10 text-sm text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Searching accounts...
          </div>
        ) : trimmed && searchError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {searchError}
          </p>
        ) : displayedUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            description={
              trimmed
                ? `No accounts matched "${trimmed}".`
                : "You're already following everyone on Social Hub!"
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {displayedUsers.map((user) => (
              <li
                key={user.id}
                className="flex items-center justify-between gap-3 p-3.5"
              >
                <Link
                  href={`/u/${user.username}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <UserAvatar
                    src={user.image}
                    name={user.name}
                    username={user.username}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1 truncate text-sm font-semibold">
                      {user.username}
                      {user.isPrivate ? (
                        <Lock
                          aria-label="Private account"
                          className="size-3.5 text-muted-foreground"
                        />
                      ) : null}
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
                    initialRequested={user.isRequested}
                    size="sm"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
