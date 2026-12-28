import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera } from "lucide-react";
import { PostGrid } from "@/components/posts/PostGrid";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { requireUser } from "@/lib/auth";
import { getUserGridPosts } from "@/lib/queries/posts";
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

  const postsPage = await getUserGridPosts({
    profileUserId: profile.id,
    limit: 18,
  });

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileHeader profile={profile} />
      <Separator className="mb-6" />

      {postsPage.items.length === 0 ? (
        <EmptyState
          icon={Camera}
          title={profile.isOwner ? "Share your first photo" : "No posts yet"}
          description={
            profile.isOwner
              ? "When you share photos or videos, they will appear on your profile grid."
              : `@${profile.username} hasn't shared any posts yet.`
          }
          action={
            profile.isOwner ? (
              <Link href="/create" className={buttonVariants()}>
                Create post
              </Link>
            ) : undefined
          }
        />
      ) : (
        <PostGrid
          initialItems={postsPage.items}
          initialNextCursor={postsPage.nextCursor}
          fetchUrlBase={`/api/posts?scope=user&userId=${encodeURIComponent(profile.id)}`}
        />
      )}
    </div>
  );
}
