import { NotificationsClient } from "@/components/notifications/NotificationsClient";
import { requireUser } from "@/lib/auth";
import { getNotifications } from "@/lib/queries/notifications";

export default async function NotificationsPage() {
  const viewer = await requireUser();
  const page = await getNotifications({ viewerId: viewer.id, limit: 20 });

  return (
    <NotificationsClient
      initialItems={page.items}
      initialNextCursor={page.nextCursor}
    />
  );
}
