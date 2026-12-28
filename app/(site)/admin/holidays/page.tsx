import { HolidaysAdmin } from "@/components/admin/holidays-admin";
import { requireAdminPage } from "@/lib/admin-page";
import { listHolidays } from "@/lib/master-data";

export default async function HolidaysPage() {
  return <HolidaysAdmin rows={await listHolidays(await requireAdminPage())} />;
}
