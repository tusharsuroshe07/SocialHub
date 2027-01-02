import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { ProfileGridTabs } from "@/components/profile/ProfileGridTabs";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Separator } from "@/components/ui/separator";
import { requireUser } from "@/lib/auth";
import { getUserCollections } from "@/lib/queries/collections";
import { getSavedGridPosts, getUserGridPosts } from "@/lib/queries/posts";
import { getProfileByUsername } from "@/lib/queries/users";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const viewer = await requireUser();
  const { username } = await params;

  const profile = await getProfileByUsername(username, viewer.id);
  if (!profile) {
    notFound();
  }

  const isLockedAccount =
    profile.isPrivate && !profile.isOwner && !profile.isFollowing;

  // Never query posts or private Saved bookmarks when the viewer cannot see this account.
  const [postsPage, savedPage, collections] = isLockedAccount
    ? [{ items: [], nextCursor: null }, null, []]
    : await Promise.all([
        getUserGridPosts({
          profileUserId: profile.id,
          viewerId: viewer.id,
          limit: 18,
        }),
        profile.isOwner
          ? getSavedGridPosts({
              profileUserId: profile.id,
              viewerId: viewer.id,
              limit: 18,
            })
          : Promise.resolve(null),
        profile.isOwner ? getUserCollections(viewer.id) : Promise.resolve([]),
      ]);

  return (
    <div className="mx-auto max-w-4xl">
      {/* Key only by profile.id so switching users resets counts without closing an open modal on revalidatePath. */}
      <ProfileHeader key={profile.id} profile={profile} />
      <Separator className="mb-4" />
      {isLockedAccount ? (
        <EmptyState
          icon={Lock}
          title="This account is private"
          description={`Follow @${profile.username} to see their photos and videos.`}
        />
      ) : (
        <ProfileGridTabs
          profileId={profile.id}
          username={profile.username}
          isOwner={profile.isOwner}
          postsPage={postsPage}
          savedPage={savedPage}
          collections={collections}
        />
      )}
    </div>
  );
}
