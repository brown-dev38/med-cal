import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";

export async function AppHeader() {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/calendar" className="flex min-w-0 items-center gap-3">
          <Logo />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-slate-900 sm:text-base">
              ปฏิทินกิจกรรมงานวิชาการ
            </span>
            <span className="hidden truncate text-[11px] text-slate-500 sm:block">
              ระบบจองกิจกรรมและอนุมัติตามหน่วยงาน
            </span>
          </span>
        </Link>
        <UserMenu user={user && { fullName: user.fullName, role: user.role }} />
      </div>
    </header>
  );
}
