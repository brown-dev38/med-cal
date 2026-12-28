import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default function LoginPage() {
  return (
    <div className="mx-auto mt-8 max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-bold text-slate-900">เข้าสู่ระบบ</h1>
      <p className="mt-1 mb-5 text-xs text-slate-500">
        สำหรับเจ้าหน้าที่ หากยังไม่มีบัญชี กรุณาติดต่อผู้ดูแลระบบ
      </p>
      <LoginForm />
    </div>
  );
}
