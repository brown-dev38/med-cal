import { AdminSuspense } from "@/components/admin/admin-suspense";
import { UnitsAdmin } from "@/components/admin/units-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listUnits } from "@/lib/master-data";

export default function UnitsPage() {
  return (
    <AdminSuspense>
      <Units />
    </AdminSuspense>
  );
}

async function Units() {
  return <UnitsAdmin rows={await listUnits(await requireAdminPage())} />;
}
