import { EditProfileForm } from "@/components/profile/EditProfileForm";
import { requireUser } from "@/lib/auth";
import { getCloudinaryCloudName } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

export default async function EditProfilePage() {
  const sessionUser = await requireUser();

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      name: true,
      username: true,
      bio: true,
      image: true,
      isPrivate: true,
    },
  });

  return (
    <div className="mx-auto max-w-xl">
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
