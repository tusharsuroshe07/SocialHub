import Link from "next/link";
import { ChevronRight, Star } from "lucide-react";
import { EditProfileForm } from "@/components/profile/EditProfileForm";
import { requireUser } from "@/lib/auth";
import { getCloudinaryCloudName } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

export default async function EditProfilePage() {
  const sessionUser = await requireUser();

  const [user, closeFriendsCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        name: true,
        username: true,
        bio: true,
        image: true,
        isPrivate: true,
      },
    }),
    prisma.closeFriend.count({ where: { ownerId: sessionUser.id } }),
  ]);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link
        href="/settings/close-friends"
        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:bg-muted/50"
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Star className="size-4 fill-white" />
          </span>
          <div>
            <p className="text-sm font-semibold">Close Friends</p>
            <p className="text-xs text-muted-foreground">
              {closeFriendsCount === 0
                ? "Add people to share private Close Friends posts."
                : `${closeFriendsCount} ${closeFriendsCount === 1 ? "person" : "people"} on your Close Friends list.`}
            </p>
          </div>
        </div>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>

      <EditProfileForm
        cloudName={getCloudinaryCloudName()}
        initialProfile={{
          name: user?.name ?? "",
          username: user?.username ?? sessionUser.username,
          bio: user?.bio ?? "",
          image: user?.image ?? null,
          isPrivate: user?.isPrivate ?? false,
        }}
      />
    </div>
  );
}
