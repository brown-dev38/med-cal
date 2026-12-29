import { z } from "zod";
import { splitLinks } from "./links";
import { AUDIT_ACTIONS, AUDIT_ENTITIES, BOOKING_STATUSES, ROLE_CODES } from "./types";
import { toRange } from "./time";

const id = z.number().int().positive();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "เวลาไม่ถูกต้อง");
const date = z.iso.date("วันที่ไม่ถูกต้อง");
const text = (max: number, label: string) =>
  z.string().trim().min(1, `กรุณาระบุ${label}`).max(max, `${label}ยาวเกิน ${max} ตัวอักษร`);

export const bookingSchema = z
  .object({
    title: text(200, "ชื่อกิจกรรม"),
    activityUnitId: z.number("กรุณาเลือกงานกิจกรรม").int().positive(),
    locationId: z.number("กรุณาเลือกสถานที่").int().positive(),
    onlineLocationId: id.nullable(),
    // Often a whole pasted invitation with the meeting ID and passcode.
    meetingUrl: z
      .string()
      .trim()
      .max(5000, "ลิงก์ประชุมยาวเกิน 5000 ตัวอักษร")
      .refine((v) => !v || splitLinks(v).some((p) => p.isLink), "ต้องมีลิงก์ที่ขึ้นต้นด้วย https://"),
    startDate: date,
    endDate: date,
    startTime: time,
    endTime: time,
    isAllDay: z.boolean(),
    description: z.string().trim().max(5000, "รายละเอียดยาวเกิน 5000 ตัวอักษร"),
    intent: z.enum(["draft", "submit"]),
  })
  .superRefine((v, ctx) => {
    if (v.endDate < v.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม" });
      return;
    }
    const { startAt, endAt } = toRange(v);
    if (endAt <= startAt)
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม" });
  });
export type BookingInput = z.infer<typeof bookingSchema>;

const instant = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
const csv = z
  .string()
  .optional()
  .transform((v) => (v === undefined ? undefined : v.split(",").filter(Boolean)));

export const bookingQuerySchema = z
  .object({
    start: instant,
    end: instant,
    unitIds: csv.pipe(z.array(z.string().regex(/^\d{1,9}$/).transform(Number)).optional()),
    statuses: csv.pipe(z.array(z.enum(BOOKING_STATUSES)).optional()),
    search: z.string().trim().max(200).optional(),
  })
  .refine((v) => v.end > v.start && v.end.getTime() - v.start.getTime() <= 400 * 864e5, {
    message: "ช่วงวันที่ไม่ถูกต้อง (ไม่เกิน 400 วัน)",
    path: ["end"],
  });
export type BookingQuery = z.infer<typeof bookingQuerySchema>;

export const conflictQuerySchema = z
  .object({
    bookingId: z.coerce.number().int().positive().optional(),
    locationId: z.coerce.number().int().positive(),
    startAt: instant,
    endAt: instant,
    isAllDay: z.enum(["true", "false"]).transform((v) => v === "true"),
  })
  .refine((v) => v.endAt > v.startAt, { message: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม", path: ["endAt"] });
export type ConflictQuery = z.infer<typeof conflictQuerySchema>;

export const auditQuerySchema = z.object({
  start: instant,
  end: instant,
  action: z.enum(AUDIT_ACTIONS).optional(),
  entityType: z.enum(AUDIT_ENTITIES).optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;

export const idSchema = z.coerce.number().int().positive();
export const adminNoteSchema = text(2000, "เหตุผลหรือข้อเสนอแนะ");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(191).pipe(z.email("อีเมลไม่ถูกต้อง")),
  password: z.string().min(1, "กรุณาระบุรหัสผ่าน").max(200),
});

export const unitSchema = z.object({
  code: text(30, "รหัสงาน").transform((v) => v.toUpperCase()),
  name: text(120, "ชื่องาน"),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "รหัสสีไม่ถูกต้อง"),
  isActive: z.boolean(),
});
export type UnitInput = z.input<typeof unitSchema>;

export const locationSchema = z.object({
  name: text(120, "ชื่อสถานที่"),
  capacity: z.number().int().positive("ความจุต้องมากกว่า 0").max(1_000_000).nullable(),
  isOnline: z.boolean(),
  isActive: z.boolean(),
});
export type LocationInput = z.input<typeof locationSchema>;

export const holidaySchema = z.object({ date, name: text(150, "ชื่อวันหยุด") });
export type HolidayInput = z.input<typeof holidaySchema>;

// bcrypt only reads the first 72 bytes, and a Thai character takes three.
const password = z
  .string()
  .min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร")
  .refine((v) => new TextEncoder().encode(v).length <= 72, "รหัสผ่านยาวเกินไป");

export const userSchema = z.object({
  email: z.string().trim().toLowerCase().max(191).pipe(z.email("อีเมลไม่ถูกต้อง")),
  fullName: text(150, "ชื่อ-สกุล"),
  role: z.enum(ROLE_CODES),
  isActive: z.boolean(),
  allUnits: z.boolean(),
  unitIds: z.array(id),
  /** Required when creating; leave out to keep the current password. */
  password: password.optional(),
});
export type UserInput = z.input<typeof userSchema>;

/** What people may change about themselves. Role and units stay with the admins. */
export const accountSchema = userSchema.pick({ email: true, fullName: true }).extend({
  /** Needed to change the email or the password. */
  currentPassword: z.string().max(200).optional(),
  newPassword: password.optional(),
});
export type AccountInput = z.input<typeof accountSchema>;

export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}
