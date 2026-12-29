import { Skeleton } from "antd";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountForm } from "@/components/account-form";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";

export const metadata: Metadata = { title: "บัญชีของฉัน" };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-bold text-slate-900">บัญชีของฉัน</h1>
      <Suspense fallback={<Skeleton active paragraph={{ rows: 8 }} />}>
        <Account />
      </Suspense>
    </div>
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <>
      <p className="mt-1 mb-5 text-xs text-slate-500">
        บทบาท: {ROLE_LABEL[user.role]} — หากต้องการเปลี่ยนบทบาทหรืองานที่สังกัด กรุณาติดต่อผู้ดูแลระบบ
      </p>
      <AccountForm fullName={user.fullName} email={user.email} />
    </>
  );
}
