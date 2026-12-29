import bcrypt from "bcryptjs";
import { afterAll, beforeEach, expect, it } from "vitest";
import { updateAccount } from "@/lib/account";
import { getAuditLog } from "@/lib/audit-log";
import { signIn } from "@/lib/auth";
import { approveBooking, createBooking, rejectBooking, updateBooking } from "@/lib/bookings";
import { db } from "@/lib/db";
import { deleteHoliday, saveHoliday, saveLocation, saveUnit, saveUser } from "@/lib/master-data";
import { auditQuerySchema, type BookingInput } from "@/lib/schemas";
import type { Actor } from "@/lib/types";

let admin: Actor & { id: number }, email: string, input: BookingInput, stamp: string;

beforeEach(async () => {
  stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  email = `audit${stamp}@test.local`;
  for (const code of ["ADMIN", "OFFICER"])
    await db.role.upsert({ where: { code }, create: { code, name: code }, update: {} });
  const user = await db.user.create({
    data: { email, fullName: "ผู้ตรวจ", passwordHash: await bcrypt.hash("old-password", 4), role: { connect: { code: "ADMIN" } } },
  });
  admin = { id: user.id, role: "ADMIN", unitIds: [] };
  const unit = await db.activityUnit.create({ data: { code: `U${stamp}`, name: "งาน", colorHex: "#2563eb" } });
  const room = await db.location.create({ data: { name: `R${stamp}` } });
  input = {
    title: "ประชุม", activityUnitId: unit.id, locationId: room.id, onlineLocationId: null, meetingUrl: "",
    startDate: "2031-01-05", endDate: "2031-01-05", startTime: "09:00", endTime: "12:00",
    isAllDay: false, description: "", intent: "submit",
  };
  await db.auditLog.deleteMany();
});
afterAll(() => db.$disconnect());

const logs = async (extra: object = {}) =>
  (await getAuditLog(admin, auditQuerySchema.parse({
    start: "2020-01-01T00:00:00Z", end: "2100-01-01T00:00:00Z", ...extra,
  }))).rows;

it("records a booking's life, newest first, with old and new values", async () => {
  const { id } = await createBooking(admin, input);
  await updateBooking(admin, id, input); // nothing changed
  await updateBooking(admin, id, { ...input, endTime: "13:00", meetingUrl: "https://zoom.us/secret" });
  await approveBooking(admin, id);
  const rows = await logs({ entityType: "BOOKING" });
  expect(rows.map((r) => r.action)).toEqual(["APPROVE", "UPDATE", "CREATE"]);
  expect(rows[1]).toMatchObject({ actorName: "ผู้ตรวจ", actorEmail: email, label: "ประชุม" });
  expect(rows[1].changes).toEqual(expect.arrayContaining([
    { field: "meetingUrl" },
    { field: "schedule", from: "5 มกราคม 2574 09:00–12:00", to: "5 มกราคม 2574 09:00–13:00" },
  ]));
  expect(rows[0].changes).toEqual([{ field: "status", from: "รออนุมัติ", to: "อนุมัติแล้ว" }]);
  expect(JSON.stringify(rows)).not.toContain("secret");
});
it("records nothing when the change fails", async () => {
  const { id } = await createBooking(admin, input);
  await approveBooking(admin, id);
  await expect(rejectBooking(admin, id, "ไม่ได้")).rejects.toMatchObject({ code: "INVALID_STATE" });
  await expect(saveUnit(admin, null, { code: `U${stamp}`, name: "ซ้ำ", colorHex: "#2563eb", isActive: true })).rejects.toThrow();
  expect((await logs()).map((r) => r.action)).toEqual(["APPROVE", "CREATE"]);
});
it("records settings and user changes without the password", async () => {
  await saveUnit(admin, input.activityUnitId, { code: `U${stamp}`, name: "งานใหม่", colorHex: "#2563eb", isActive: true });
  await saveLocation(admin, null, { name: `Z${stamp}`, capacity: null, isOnline: true, isActive: true });
  await saveHoliday(admin, null, { date: "2031-02-03", name: "หยุด" });
  await deleteHoliday(admin, (await db.holiday.findFirstOrThrow({ where: { name: "หยุด" } })).id);
  await saveUser(admin, null, { email: `n${email}`, fullName: "ใหม่", role: "OFFICER", isActive: true, allUnits: true, unitIds: [], password: "top-secret-1" });
  await updateAccount(admin, { email, fullName: "ชื่อใหม่", newPassword: "top-secret-2", currentPassword: "old-password" }, "t");
  const rows = await logs();
  expect(rows.map((r) => `${r.entityType} ${r.action}`)).toEqual([
    "USER UPDATE", "USER CREATE", "HOLIDAY DELETE", "HOLIDAY CREATE", "ONLINE_CHANNEL CREATE", "UNIT UPDATE",
  ]);
  expect(rows[0].changes).toEqual([{ field: "fullName", from: "ผู้ตรวจ", to: "ชื่อใหม่" }, { field: "password" }]);
  expect(rows[5].changes).toEqual([{ field: "name", from: "งาน", to: "งานใหม่" }]);
  expect(JSON.stringify(rows)).not.toContain("top-secret");
});
it("records logins, and failures without naming a user", async () => {
  await signIn(email, "old-password", "a");
  await expect(signIn(email, "wrong", "a")).rejects.toThrow();
  const [failed, ok] = await logs({ search: email });
  expect(failed).toMatchObject({ action: "LOGIN_FAILED", actorName: null, label: email });
  expect(ok).toMatchObject({ action: "LOGIN", actorName: "ผู้ตรวจ" });
});
it("is for admins only", async () => {
  const query = auditQuerySchema.parse({ start: "2020-01-01T00:00:00Z", end: "2100-01-01T00:00:00Z" });
  await expect(getAuditLog({ ...admin, role: "OFFICER" }, query)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(getAuditLog({ id: null, role: "VIEWER", unitIds: [] }, query)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
});
