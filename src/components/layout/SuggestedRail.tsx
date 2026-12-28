import Link from "next/link";
import { FollowButton } from "@/components/profile/FollowButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { getSuggestedUsers } from "@/lib/queries/users";

interface SuggestedRailProps {
  viewerId: string;
}

export async function SuggestedRail({ viewerId }: SuggestedRailProps) {
  const suggested = await getSuggestedUsers(viewerId, 5);

  return (
    <aside className="hidden w-[300px] shrink-0 xl:block">
      <div className="sticky top-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Suggested for you
          </h2>
          <Link
            href="/search"
            className="text-xs font-semibold text-foreground hover:text-muted-foreground"
          >
            See all
          </Link>
        </div>

        {suggested.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
            You&apos;re all caught up—no new accounts to suggest right now.
          </div>
        ) : (
          <ul className="space-y-3">
            {suggested.map((user) => (
              <li
                key={user.id}
                className="flex items-center justify-between gap-3"
              >
                <Link
                  href={`/u/${user.username}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <UserAvatar
                    src={user.image}
                    name={user.name}
                    username={user.username}
                    size="sm"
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
                <FollowButton
                  targetUserId={user.id}
                  initialFollowing={false}
                  size="sm"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
