import { Skeleton } from "antd";
import { Suspense } from "react";
import { CalendarWorkspace } from "@/components/calendar/workspace";
import { getCurrentUser } from "@/lib/auth";
import { todayKey } from "@/lib/time";

export default function CalendarPage() {
  return (
    <Suspense fallback={<Skeleton active paragraph={{ rows: 12 }} />}>
      <Workspace />
    </Suspense>
  );
}

async function Workspace() {
  const user = await getCurrentUser();
  return (
    <CalendarWorkspace
      role={user?.role ?? "VIEWER"}
      unitIds={user?.unitIds ?? []}
      today={todayKey()}
    />
  );
}
