import { OnlineChannelsAdmin } from "@/components/admin/online-channels-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listLocations } from "@/lib/master-data";

export default async function OnlineChannelsPage() {
  const rows = await listLocations(await requireAdminPage());
  return <OnlineChannelsAdmin rows={rows.filter((l) => l.isOnline)} />;
}
