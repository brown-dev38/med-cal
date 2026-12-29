import type { AuditAction, AuditEntity, BookingStatus, RoleCode } from "./types";

export const ROLE_LABEL: Record<RoleCode, string> = {
  ADMIN: "ผู้ดูแลระบบ",
  OFFICER: "เจ้าหน้าที่",
  VIEWER: "ผู้ชม",
};

export const AUDIT_ACTION_META: Record<AuditAction, { label: string; color: string }> = {
  LOGIN: { label: "เข้าสู่ระบบ", color: "default" },
  LOGIN_FAILED: { label: "เข้าสู่ระบบไม่สำเร็จ", color: "red" },
  LOGOUT: { label: "ออกจากระบบ", color: "default" },
  CREATE: { label: "เพิ่ม", color: "green" },
  UPDATE: { label: "แก้ไข", color: "blue" },
  DELETE: { label: "ลบ", color: "red" },
  APPROVE: { label: "อนุมัติ", color: "green" },
  REQUEST_REVISION: { label: "ส่งกลับแก้ไข", color: "orange" },
  REJECT: { label: "ไม่อนุมัติ", color: "red" },
  CANCEL: { label: "ยกเลิก", color: "red" },
  ATTACH: { label: "แนบไฟล์", color: "blue" },
  DETACH: { label: "ลบไฟล์แนบ", color: "orange" },
};

export const AUDIT_ENTITY_LABEL: Record<AuditEntity, string> = {
  BOOKING: "กิจกรรม",
  UNIT: "งานกิจกรรม",
  LOCATION: "สถานที่",
  ONLINE_CHANNEL: "ช่องทางออนไลน์",
  HOLIDAY: "วันหยุด",
  USER: "ผู้ใช้งาน",
};

export const AUDIT_FIELD_LABEL: Record<string, string> = {
  title: "ชื่อกิจกรรม",
  unit: "งานกิจกรรม",
  location: "สถานที่",
  onlineChannel: "ช่องทางออนไลน์",
  meetingUrl: "ลิงก์ประชุม",
  schedule: "วันเวลา",
  description: "รายละเอียด",
  status: "สถานะ",
  adminNote: "หมายเหตุผู้ดูแล",
  attachment: "ไฟล์แนบ",
  code: "รหัส",
  name: "ชื่อ",
  color: "สี",
  capacity: "ความจุ",
  date: "วันที่",
  isActive: "เปิดใช้งาน",
  fullName: "ชื่อ-สกุล",
  email: "อีเมล",
  role: "บทบาท",
  units: "งานที่สังกัด",
  password: "รหัสผ่าน",
};

export const STATUS_META: Record<BookingStatus, { label: string; badge: string }> = {
  APPROVED: { label: "อนุมัติแล้ว", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "รออนุมัติ", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  REVISION: { label: "ส่งกลับแก้ไข", badge: "bg-orange-50 text-orange-700 border-orange-200" },
  REJECTED: { label: "ไม่อนุมัติ", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  DRAFT: { label: "ฉบับร่าง", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  CANCELLED: { label: "ยกเลิกแล้ว", badge: "bg-slate-100 text-slate-500 border-slate-200" },
};
