import { CloseFriendsManager } from "@/components/profile/CloseFriendsManager";
import { requireUser } from "@/lib/auth";
import { getCloseFriendsCandidates } from "@/lib/queries/close-friends";

export default async function CloseFriendsPage() {
  const user = await requireUser();
  const candidates = await getCloseFriendsCandidates(user.id);

  return <CloseFriendsManager initialUsers={candidates} />;
}
