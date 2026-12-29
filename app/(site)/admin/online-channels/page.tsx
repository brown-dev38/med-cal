import { AdminSuspense } from "@/components/admin/admin-suspense";
import { OnlineChannelsAdmin } from "@/components/admin/online-channels-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listLocations } from "@/lib/master-data";

export default function OnlineChannelsPage() {
  return (
    <AdminSuspense>
      <OnlineChannels />
    </AdminSuspense>
  );
}

async function OnlineChannels() {
  const rows = await listLocations(await requireAdminPage());
  return <OnlineChannelsAdmin rows={rows.filter((l) => l.isOnline)} />;
}
