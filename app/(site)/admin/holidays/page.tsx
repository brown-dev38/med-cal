import { AdminSuspense } from "@/components/admin/admin-suspense";
import { HolidaysAdmin } from "@/components/admin/holidays-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listHolidays } from "@/lib/master-data";

export default function HolidaysPage() {
  return (
    <AdminSuspense>
      <Holidays />
    </AdminSuspense>
  );
}

async function Holidays() {
  return <HolidaysAdmin rows={await listHolidays(await requireAdminPage())} />;
}
