import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default function LoginPage() {
  return (
    <div className="mx-auto mt-8 max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex flex-col items-center border-b border-slate-100 pb-5 text-center">
        <Logo className="h-24 w-24" />
        <p className="mt-3 text-xl font-bold text-slate-900">MedCal</p>
        <p className="text-sm text-slate-600">ระบบปฏิทินกิจกรรม</p>
        <p className="mt-1 text-xs text-slate-500">คณะแพทยศาสตร์ มหาวิทยาลัยพะเยา</p>
      </div>
      <h1 className="text-lg font-bold text-slate-900">เข้าสู่ระบบ</h1>
      <p className="mt-1 mb-5 text-xs text-slate-500">
        สำหรับเจ้าหน้าที่ หากยังไม่มีบัญชี กรุณาติดต่อผู้ดูแลระบบ
      </p>
      <LoginForm />
    </div>
  );
}
