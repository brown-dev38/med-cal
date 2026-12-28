import { UnitsAdmin } from "@/components/admin/units-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listUnits } from "@/lib/master-data";

export default async function UnitsPage() {
  return <UnitsAdmin rows={await listUnits(await requireAdminPage())} />;
}
