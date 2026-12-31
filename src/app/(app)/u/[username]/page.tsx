import { notFound } from "next/navigation";
import { ProfileGridTabs } from "@/components/profile/ProfileGridTabs";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { Separator } from "@/components/ui/separator";
import { requireUser } from "@/lib/auth";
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

  // Only query private Saved bookmarks when the signed-in user owns this profile.
  const [postsPage, savedPage] = await Promise.all([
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
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      {/* Key only by profile.id so switching users resets counts without closing an open modal on revalidatePath. */}
      <ProfileHeader key={profile.id} profile={profile} />
      <Separator className="mb-4" />
      <ProfileGridTabs
        profileId={profile.id}
        username={profile.username}
        isOwner={profile.isOwner}
        postsPage={postsPage}
        savedPage={savedPage}
      />
    </div>
  );
}
