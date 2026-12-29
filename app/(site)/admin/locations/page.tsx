import { AdminSuspense } from "@/components/admin/admin-suspense";
import { LocationsAdmin } from "@/components/admin/locations-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listLocations } from "@/lib/master-data";

export default function LocationsPage() {
  return (
    <AdminSuspense>
      <Locations />
    </AdminSuspense>
  );
}

async function Locations() {
  const rows = await listLocations(await requireAdminPage());
  return <LocationsAdmin rows={rows.filter((l) => !l.isOnline)} />;
}
