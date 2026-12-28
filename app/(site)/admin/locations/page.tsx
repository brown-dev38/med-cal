import { LocationsAdmin } from "@/components/admin/locations-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listLocations } from "@/lib/master-data";

export default async function LocationsPage() {
  return <LocationsAdmin rows={await listLocations(await requireAdminPage())} />;
}
