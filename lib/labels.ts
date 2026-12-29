import type { BookingStatus, RoleCode } from "./types";

export const ROLE_LABEL: Record<RoleCode, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  OFFICER: "เจ้าหน้าที่",
  VIEWER: "ผู้ชม",
};

export const STATUS_META: Record<BookingStatus, { label: string; badge: string }> = {
  APPROVED: { label: "อนุมัติแล้ว", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "รออนุมัติ", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  REVISION: { label: "ส่งกลับแก้ไข", badge: "bg-orange-50 text-orange-700 border-orange-200" },
  REJECTED: { label: "ไม่อนุมัติ", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  DRAFT: { label: "ฉบับร่าง", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  CANCELLED: { label: "ยกเลิกแล้ว", badge: "bg-slate-100 text-slate-500 border-slate-200" },
};
