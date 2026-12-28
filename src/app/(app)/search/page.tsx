import { SearchUsersClient } from "@/components/profile/SearchUsersClient";
import { requireUser } from "@/lib/auth";
import { getSuggestedUsers } from "@/lib/queries/users";

export default async function SearchPage() {
  const viewer = await requireUser();
  const suggested = await getSuggestedUsers(viewer.id, 10);

  return <SearchUsersClient initialSuggested={suggested} />;
}
