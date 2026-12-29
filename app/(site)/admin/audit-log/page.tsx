import { AdminSuspense } from "@/components/admin/admin-suspense";
import { AuditLog } from "@/components/admin/audit-log";
import { requireAdminPage } from "@/lib/admin-page";
import { AUDIT_PAGE_SIZE } from "@/lib/audit-log";
import { todayKey } from "@/lib/time";

export default function AuditLogPage() {
  return (
    <AdminSuspense>
      <Log />
    </AdminSuspense>
  );
}

async function Log() {
  await requireAdminPage();
  return <AuditLog today={todayKey()} pageSize={AUDIT_PAGE_SIZE} />;
}
