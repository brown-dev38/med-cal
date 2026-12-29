import { LocationsAdmin } from "@/components/admin/locations-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listLocations } from "@/lib/master-data";

export default async function LocationsPage() {
  const rows = await listLocations(await requireAdminPage());
  return <LocationsAdmin rows={rows.filter((l) => !l.isOnline)} />;
}
