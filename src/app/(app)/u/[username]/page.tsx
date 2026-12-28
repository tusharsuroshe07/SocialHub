import { notFound } from "next/navigation";
import { Grid3X3 } from "lucide-react";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Separator } from "@/components/ui/separator";
import { requireUser } from "@/lib/auth";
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

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileHeader profile={profile} />
      <Separator className="mb-6" />
      <EmptyState
        icon={Grid3X3}
        title="Posts grid arrives in Milestone 5"
        description={
          profile.postsCount > 0
            ? `${profile.username} has ${profile.postsCount} ${profile.postsCount === 1 ? "post" : "posts"} waiting in Neon.`
            : "Photos and videos will appear in a 3-column grid here."
        }
      />
    </div>
  );
}
