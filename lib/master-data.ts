import "server-only";
import bcrypt from "bcryptjs";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "./audit";
import { diffValues, onOff, type AuditValues } from "./audit-diff";
import { requireAdmin } from "./bookings";
import { db, type Tx } from "./db";
import { AppError } from "./errors";
import { ROLE_LABEL } from "./labels";
import {
  holidaySchema, locationSchema, unitSchema, userSchema,
  type HolidayInput, type LocationInput, type UnitInput, type UserInput,
} from "./schemas";
import { formatThaiDate, fromDateColumn, toDateColumn } from "./time";
import type { Actor, AuditEntity, HolidayDto, MasterData, RoleCode, UserDto } from "./types";

export async function getMasterData(): Promise<MasterData> {
  const [units, locations, holidays] = await Promise.all([
    db.activityUnit.findMany({ where: { isActive: true }, orderBy: { id: "asc" } }),
    db.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    loadHolidays(),
  ]);
  return { units, locations, holidays };
}

async function loadHolidays(): Promise<HolidayDto[]> {
  const rows = await db.holiday.findMany({ orderBy: { date: "asc" } });
  return rows.map((h) => ({ ...h, date: fromDateColumn(h.date) }));
}

export async function listUnits(actor: Actor) {
  requireAdmin(actor);
  return db.activityUnit.findMany({ orderBy: { id: "asc" } });
}

export async function listLocations(actor: Actor) {
  requireAdmin(actor);
  return db.location.findMany({ orderBy: { id: "asc" } });
}

export async function listHolidays(actor: Actor) {
  requireAdmin(actor);
  return loadHolidays();
}

export async function listUsers(actor: Actor): Promise<UserDto[]> {
  requireAdmin(actor);
  const users = await db.user.findMany({
    include: { role: true, units: true },
    orderBy: { id: "asc" },
  });
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role.code as RoleCode,
    isActive: u.isActive,
    allUnits: u.allUnits,
    unitIds: u.units.map((x) => x.activityUnitId),
  }));
}

export async function saveUnit(actor: Actor, id: number | null, payload: UnitInput) {
  requireAdmin(actor);
  const data = unitSchema.parse(payload);
  await unique({ code: "รหัสงานนี้มีอยู่แล้ว" }, () =>
    saveAudited(actor, id, {
      find: (tx, id) => tx.activityUnit.findUnique({ where: { id } }),
      write: (tx) =>
        id === null
          ? tx.activityUnit.create({ data })
          : tx.activityUnit.update({ where: { id }, data }),
      describe: (u) => ({
        entityType: "UNIT",
        label: u.name,
        values: { code: u.code, name: u.name, color: u.colorHex, isActive: onOff(u.isActive) },
      }),
    }),
  );
}

export async function saveLocation(actor: Actor, id: number | null, payload: LocationInput) {
  requireAdmin(actor);
  const data = locationSchema.parse(payload);
  await unique({ name: "มีสถานที่หรือช่องทางออนไลน์ชื่อนี้อยู่แล้ว" }, () =>
    saveAudited(actor, id, {
      find: (tx, id) => tx.location.findUnique({ where: { id } }),
      write: (tx) =>
        id === null ? tx.location.create({ data }) : tx.location.update({ where: { id }, data }),
      describe: (l) => ({
        entityType: l.isOnline ? "ONLINE_CHANNEL" : "LOCATION",
        label: l.name,
        values: { name: l.name, capacity: l.capacity?.toString() ?? null, isActive: onOff(l.isActive) },
      }),
    }),
  );
}

export async function saveHoliday(actor: Actor, id: number | null, payload: HolidayInput) {
  requireAdmin(actor);
  const { date, name } = holidaySchema.parse(payload);
  const data = { date: toDateColumn(date), name };
  await unique({ date: "มีวันหยุดในวันที่นี้อยู่แล้ว" }, () =>
    saveAudited(actor, id, {
      find: (tx, id) => tx.holiday.findUnique({ where: { id } }),
      write: (tx) =>
        id === null ? tx.holiday.create({ data }) : tx.holiday.update({ where: { id }, data }),
      describe: (h) => ({ entityType: "HOLIDAY", label: h.name, values: holidayValues(h) }),
    }),
  );
}

export async function deleteHoliday(actor: Actor, id: number) {
  requireAdmin(actor);
  await db.$transaction(async (tx) => {
    const row = await tx.holiday.findUnique({ where: { id } });
    const { count } = await tx.holiday.deleteMany({ where: { id } });
    // Already gone is what the caller wanted.
    if (!row || !count) return;
    await writeAudit(tx, actor.id, {
      action: "DELETE", entityType: "HOLIDAY", entityId: id, label: row.name,
      changes: diffValues(holidayValues(row), null),
    });
  });
}

const holidayValues = (h: { date: Date; name: string }) => ({
  date: formatThaiDate(fromDateColumn(h.date)),
  name: h.name,
});

/** Creates or updates a row and logs what changed, in one transaction. */
function saveAudited<Row extends { id: number }>(
  actor: Actor,
  id: number | null,
  p: {
    find: (tx: Tx, id: number) => Promise<Row | null>;
    write: (tx: Tx) => Promise<Row>;
    describe: (row: Row) => { entityType: AuditEntity; label: string; values: AuditValues };
  },
) {
  return db.$transaction(async (tx) => {
    const before = id === null ? null : await p.find(tx, id);
    const row = await p.write(tx);
    const { values, ...what } = p.describe(row);
    await writeAudit(tx, actor.id, {
      action: id === null ? "CREATE" : "UPDATE", entityId: row.id, ...what,
      changes: diffValues(before && p.describe(before).values, values),
    });
  });
}

export async function saveUser(actor: Actor, id: number | null, payload: UserInput) {
  requireAdmin(actor);
  const input = userSchema.parse(payload);
  if (id === null && !input.password)
    throw new AppError("VALIDATION", "กรุณาตรวจสอบข้อมูล", { password: "กรุณาตั้งรหัสผ่าน" });
  const passwordHash = input.password && (await bcrypt.hash(input.password, 12));

  await unique({ email: "อีเมลนี้มีผู้ใช้แล้ว" }, () =>
    db.$transaction((tx) => writeUser(tx, actor, id, input, passwordHash), {
      isolationLevel: "ReadCommitted",
    }),
  );
}

const userInclude = {
  role: true,
  units: { include: { unit: true }, orderBy: { activityUnitId: "asc" } },
} satisfies Prisma.UserInclude;

const userValues = (u: Prisma.UserGetPayload<{ include: typeof userInclude }>) => ({
  fullName: u.fullName,
  email: u.email,
  role: ROLE_LABEL[u.role.code as RoleCode],
  units: u.allUnits ? "ทุกงาน" : u.units.map((x) => x.unit.name).join(", ") || null,
  isActive: onOff(u.isActive),
});

async function writeUser(
  tx: Tx,
  actor: Actor,
  id: number | null,
  input: z.output<typeof userSchema>,
  passwordHash: string | undefined,
) {
  // Serialises user edits, so two admins cannot demote each other at once.
  await tx.$queryRaw`SELECT id FROM roles WHERE code = 'ADMIN' FOR UPDATE`;
  const role = await tx.role.findUniqueOrThrow({ where: { code: input.role } });
  const data = {
    email: input.email,
    fullName: input.fullName,
    isActive: input.isActive,
    allUnits: input.allUnits,
    roleId: role.id,
  };
  const units = {
    create: [...new Set(input.unitIds)].map((activityUnitId) => ({ activityUnitId })),
  };

  const log = (after: Prisma.UserGetPayload<{ include: typeof userInclude }>, before: AuditValues | null) =>
    writeAudit(tx, actor.id, {
      action: before ? "UPDATE" : "CREATE", entityType: "USER", entityId: after.id,
      label: after.fullName,
      changes: diffValues(before, { ...userValues(after), password: passwordHash ? "changed" : null }),
    });

  if (id === null) {
    const created = await tx.user.create({
      data: { ...data, passwordHash: passwordHash!, units },
      include: userInclude,
    });
    return log(created, null);
  }
  const before = await tx.user.findUnique({ where: { id }, include: userInclude });
  await tx.userActivityUnit.deleteMany({ where: { userId: id } });
  const after = await tx.user.update({
    where: { id },
    data: {
      ...data,
      units,
      ...(passwordHash ? { passwordHash, sessionVersion: { increment: 1 } } : {}),
    },
    include: userInclude,
  });
  const admins = await tx.user.count({ where: { isActive: true, role: { code: "ADMIN" } } });
  if (admins === 0)
    throw new AppError("INVALID_STATE", "ต้องมีผู้ดูแลระบบที่ใช้งานอยู่อย่างน้อย 1 คน");
  await log(after, before && userValues(before));
}

/** Turns database constraint errors into messages for the form. */
export async function unique(fields: Record<string, string>, write: () => Promise<unknown>) {
  try {
    await write();
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P2002") throw new AppError("VALIDATION", Object.values(fields)[0], fields);
    if (code === "P2025") throw new AppError("NOT_FOUND", "ไม่พบรายการนี้");
    if (code === "P2003") throw new AppError("VALIDATION", "งานที่เลือกไม่มีอยู่แล้ว");
    throw error;
  }
}
