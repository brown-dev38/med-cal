import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "./audit";
import { diffValues } from "./audit-diff";
import { scheduleChanged, statusAfterEdit } from "./booking-rules";
import { conflictFinder, hasHard, OCCUPYING, type Slot } from "./conflicts";
import { db, type Tx } from "./db";
import { AppError } from "./errors";
import { STATUS_META } from "./labels";
import {
  canCancelBooking, canChangeBooking, canEditBooking, canManageUnit, canReviewBooking,
  canViewBooking, isAdmin, isStaff,
} from "./permissions";
import {
  adminNoteSchema, bookingSchema,
  type BookingInput, type BookingQuery, type ConflictQuery,
} from "./schemas";
import {
  addDays, dateKey, formatDateSpan, formatTimeSpan, fromLocal, lastDateKey, toRange,
} from "./time";
import type {
  Actor, AuditAction, BookingDetail, BookingDto, BookingStatus, ConflictResult,
} from "./types";

const include = {
  unit: true,
  location: true,
  onlineLocation: { select: { id: true, name: true } },
  creator: { select: { fullName: true } },
} satisfies Prisma.ActivityBookingInclude;
type Row = Prisma.ActivityBookingGetPayload<{ include: typeof include }>;

const slot = (r: Omit<Slot, "isOnline"> & { location: { isOnline: boolean } }): Slot => ({
  id: r.id,
  locationId: r.locationId,
  startAt: r.startAt,
  endAt: r.endAt,
  status: r.status,
  isOnline: r.location.isOnline,
});

function toDto(actor: Actor, r: Row, conflicts: { status: BookingStatus }[]): BookingDto {
  const staff = isStaff(actor);
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    isAllDay: r.isAllDay,
    status: r.status,
    unit: { id: r.unit.id, name: r.unit.name, colorHex: r.unit.colorHex },
    location: { id: r.location.id, name: r.location.name, isOnline: r.location.isOnline },
    onlineLocation: r.onlineLocation,
    meetingUrl: actor.id === null ? null : r.meetingUrl,
    creatorName: r.creator.fullName,
    adminNote: staff ? r.adminNote : null,
    conflictCount: staff ? conflicts.length : 0,
    hasHardConflict: staff && hasHard(conflicts),
    canEdit: canEditBooking(actor, r),
    canCancel: canCancelBooking(actor, r),
    canReview: canReviewBooking(actor, r),
  };
}

/** Rows that could clash with any of `rows`, loaded with a single query. */
async function loadRivals(rows: Row[]): Promise<Slot[]> {
  const rooms = rows.filter((r) => !r.location.isOnline && OCCUPYING.includes(r.status));
  if (!rooms.length) return [];
  const rivals = await db.activityBooking.findMany({
    where: {
      deletedAt: null,
      status: { in: OCCUPYING },
      locationId: { in: [...new Set(rooms.map((r) => r.locationId))] },
      startAt: { lt: new Date(Math.max(...rooms.map((r) => r.endAt.getTime()))) },
      endAt: { gt: new Date(Math.min(...rooms.map((r) => r.startAt.getTime()))) },
    },
    select: { id: true, locationId: true, startAt: true, endAt: true, status: true },
  });
  return rivals.map((r) => ({ ...r, isOnline: false }));
}

async function toDtos(actor: Actor, rows: Row[]) {
  const conflictsOf = conflictFinder(isStaff(actor) ? await loadRivals(rows) : []);
  return rows.map((r) => toDto(actor, r, conflictsOf(slot(r))));
}

/** Row-level visibility. Always combined with the caller's own filters using AND. */
function visibleWhere(actor: Actor): Prisma.ActivityBookingWhereInput {
  if (!isStaff(actor)) return { deletedAt: null, status: "APPROVED" };
  if (isAdmin(actor)) return { deletedAt: null };
  return {
    deletedAt: null,
    OR: [{ status: { not: "DRAFT" } }, { activityUnitId: { in: actor.unitIds } }],
  };
}

export async function getBookings(actor: Actor, q: BookingQuery) {
  const rows = await db.activityBooking.findMany({
    where: {
      AND: [
        visibleWhere(actor),
        { startAt: { lt: q.end }, endAt: { gt: q.start } },
        q.unitIds ? { activityUnitId: { in: q.unitIds } } : {},
        q.statuses ? { status: { in: q.statuses } } : {},
        q.search
          ? {
              OR: [
                { title: { contains: q.search } },
                { location: { name: { contains: q.search } } },
                { onlineLocation: { name: { contains: q.search } } },
              ],
            }
          : {},
      ],
    },
    include,
    orderBy: [{ startAt: "asc" }, { id: "asc" }],
  });
  return toDtos(actor, rows);
}

/** ADMIN: everything awaiting review. OFFICER: own requests that are open or still to come. */
export async function getQueue(actor: Actor) {
  requireStaff(actor);
  const rows = await db.activityBooking.findMany({
    where: isAdmin(actor)
      ? { deletedAt: null, status: { in: ["PENDING", "REVISION"] } }
      : {
          deletedAt: null,
          createdById: actor.id!,
          OR: [
            { status: { in: ["DRAFT", "PENDING", "REVISION", "REJECTED"] } },
            { status: "APPROVED", endAt: { gte: new Date() } },
          ],
        },
    include,
    orderBy: [{ startAt: "asc" }, { id: "asc" }],
  });
  return toDtos(actor, rows);
}

export async function getBookingDetail(actor: Actor, id: number): Promise<BookingDetail> {
  const row = await db.activityBooking.findFirst({
    where: { id, deletedAt: null },
    include: { ...include, attachments: { orderBy: { id: "asc" } } },
  });
  if (!row || !canViewBooking(actor, row))
    throw new AppError("NOT_FOUND", "ไม่พบกิจกรรมนี้");
  const rivals =
    isStaff(actor) && !row.location.isOnline && OCCUPYING.includes(row.status)
      ? await db.activityBooking.findMany({
          where: conflictWhere(row),
          include,
          orderBy: { startAt: "asc" },
        })
      : [];
  return {
    ...toDto(actor, row, rivals),
    attachments:
      actor.id === null
        ? []
        : row.attachments.map((a) => ({ id: a.id, fileName: a.fileName, fileSize: a.fileSize })),
    conflicts: await toDtos(actor, rivals),
  };
}

export async function checkBookingConflicts(
  actor: Actor,
  input: ConflictQuery,
): Promise<ConflictResult> {
  requireStaff(actor);
  const location = await db.location.findUnique({ where: { id: input.locationId } });
  if (!location) throw new AppError("NOT_FOUND", "ไม่พบสถานที่นี้");
  if (location.isOnline) return { hasHardConflict: false, conflicts: [] };

  const startAt = input.isAllDay ? fromLocal(dateKey(input.startAt)) : input.startAt;
  const endAt = input.isAllDay ? fromLocal(addDays(lastDateKey(input.endAt), 1)) : input.endAt;
  const rows = await db.activityBooking.findMany({
    where: conflictWhere({ id: input.bookingId ?? 0, locationId: location.id, startAt, endAt }),
    include,
    orderBy: { startAt: "asc" },
  });
  return {
    hasHardConflict: hasHard(rows),
    conflicts: rows.map((r) => ({
      id: r.id,
      title: r.title,
      startAt: r.startAt.toISOString(),
      endAt: r.endAt.toISOString(),
      isAllDay: r.isAllDay,
      status: r.status,
      unitName: r.unit.name,
      locationName: r.location.name,
    })),
  };
}

const conflictWhere = (
  s: { id: number; locationId: number; startAt: Date; endAt: Date },
  statuses: BookingStatus[] = OCCUPYING,
): Prisma.ActivityBookingWhereInput => ({
  id: { not: s.id },
  locationId: s.locationId,
  location: { isOnline: false },
  deletedAt: null,
  status: { in: statuses },
  startAt: { lt: s.endAt },
  endAt: { gt: s.startAt },
});

export async function createBooking(actor: Actor, payload: BookingInput) {
  requireStaff(actor);
  const input = bookingSchema.parse(payload);
  requireUnit(actor, input.activityUnitId);
  await requireActive(input);
  return db.$transaction(async (tx) => {
    const row = await tx.activityBooking.create({
      data: {
        ...bookingData(input),
        status: input.intent === "draft" ? "DRAFT" : "PENDING",
        createdById: actor.id!,
      },
      include,
    });
    await writeAudit(tx, actor.id, {
      action: "CREATE", entityType: "BOOKING", entityId: row.id, label: row.title,
      changes: diffValues(null, auditValues(row)),
    });
    return { id: row.id, status: row.status as BookingStatus };
  });
}

export async function updateBooking(actor: Actor, id: number, payload: BookingInput) {
  requireStaff(actor);
  const input = bookingSchema.parse(payload);
  return withLockedBooking(actor, "UPDATE", id, async (tx, current) => {
    if (!canChangeBooking(actor, current))
      throw new AppError("FORBIDDEN", "แก้ไขได้เฉพาะกิจกรรมของตัวเอง");
    requireUnit(actor, input.activityUnitId);
    await requireActive(input, current);

    const data = bookingData(input);
    const status = statusAfterEdit(current.status, input.intent, scheduleChanged(current, data));
    await tx.activityBooking.update({
      where: { id },
      data: {
        ...data,
        status,
        ...(status === "APPROVED" ? {} : { approvedById: null, approvedAt: null }),
      },
    });
    return { id, status, needsReapproval: current.status === "APPROVED" && status === "PENDING" };
  });
}

export async function cancelBooking(actor: Actor, id: number) {
  requireStaff(actor);
  return withLockedBooking(actor, "CANCEL", id, async (tx, current) => {
    if (current.status === "CANCELLED")
      throw new AppError("INVALID_STATE", "กิจกรรมนี้ถูกยกเลิกไปแล้ว");
    if (!canCancelBooking(actor, current))
      throw new AppError("FORBIDDEN", "ยกเลิกได้เฉพาะคำขอของตัวเองที่ยังไม่ได้รับอนุมัติ");
    await tx.activityBooking.update({ where: { id }, data: { status: "CANCELLED" } });
    return { id };
  });
}

export async function approveBooking(actor: Actor, id: number) {
  requireAdmin(actor);
  return withLockedBooking(actor, "APPROVE", id, async (tx, current) => {
    requireReviewable(current.status);
    // Two overlapping requests are different rows, so approvals of the same room
    // are serialised on the location row. Lock order is always booking -> location.
    await tx.$queryRaw`SELECT id FROM locations WHERE id = ${current.locationId} FOR UPDATE`;

    const hard = await tx.activityBooking.findFirst({ where: conflictWhere(current, ["APPROVED"]) });
    if (hard)
      throw new AppError(
        "CONFLICT",
        `อนุมัติไม่ได้: สถานที่และเวลาชนกับ "${hard.title}" ที่อนุมัติแล้ว`,
      );
    await tx.activityBooking.update({
      where: { id },
      data: { status: "APPROVED", approvedById: actor.id, approvedAt: new Date(), adminNote: null },
    });
    const remainingConflicts = await tx.activityBooking.count({
      where: conflictWhere(current, ["PENDING", "REVISION"]),
    });
    return { id, remainingConflicts };
  });
}

export const requestRevision = (actor: Actor, id: number, note: string) =>
  sendBack(actor, id, note, "REVISION");

export const rejectBooking = (actor: Actor, id: number, note: string) =>
  sendBack(actor, id, note, "REJECTED");

async function sendBack(actor: Actor, id: number, note: string, status: "REVISION" | "REJECTED") {
  requireAdmin(actor);
  const adminNote = adminNoteSchema.parse(note);
  const action = status === "REVISION" ? "REQUEST_REVISION" : "REJECT";
  return withLockedBooking(actor, action, id, async (tx, current) => {
    requireReviewable(current.status);
    await tx.activityBooking.update({ where: { id }, data: { status, adminNote } });
    return { id };
  });
}

/**
 * Runs `fn` while holding the booking row, so status checks and writes cannot
 * interleave. READ COMMITTED makes reads after a lock wait see fresh data.
 * What changed is logged in the same transaction.
 */
function withLockedBooking<T>(
  actor: Actor,
  action: AuditAction,
  id: number,
  fn: (tx: Tx, current: Row) => Promise<T>,
) {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM activity_bookings WHERE id = ${id} FOR UPDATE`;
      const current = await tx.activityBooking.findFirst({ where: { id, deletedAt: null }, include });
      if (!current) throw new AppError("NOT_FOUND", "ไม่พบกิจกรรมนี้");
      const result = await fn(tx, current);
      const after = await tx.activityBooking.findUniqueOrThrow({ where: { id }, include });
      await writeAudit(tx, actor.id, {
        action, entityType: "BOOKING", entityId: id, label: after.title,
        changes: diffValues(auditValues(current), auditValues(after)),
      });
      return result;
    },
    { isolationLevel: "ReadCommitted" },
  );
}

const auditValues = (r: Row) => ({
  title: r.title,
  unit: r.unit.name,
  location: r.location.name,
  onlineChannel: r.onlineLocation?.name ?? null,
  meetingUrl: r.meetingUrl,
  schedule: `${formatDateSpan(r)} ${formatTimeSpan(r)}`,
  description: r.description,
  status: STATUS_META[r.status].label,
  adminNote: r.adminNote,
});

const bookingData = (input: BookingInput) => ({
  title: input.title,
  description: input.description || null,
  activityUnitId: input.activityUnitId,
  locationId: input.locationId,
  onlineLocationId: input.onlineLocationId,
  meetingUrl: input.meetingUrl || null,
  isAllDay: input.isAllDay,
  ...toRange(input),
});

/** Inactive units and locations can stay on a booking but cannot be newly chosen. */
async function requireActive(
  input: BookingInput,
  current?: { activityUnitId: number; locationId: number; onlineLocationId: number | null },
) {
  if (input.activityUnitId !== current?.activityUnitId) {
    const unit = await db.activityUnit.findUnique({ where: { id: input.activityUnitId } });
    if (!unit?.isActive)
      throw new AppError("VALIDATION", "งานกิจกรรมนี้ไม่เปิดใช้งาน", {
        activityUnitId: "งานกิจกรรมนี้ไม่เปิดใช้งาน",
      });
  }
  if (input.locationId !== current?.locationId) {
    const location = await db.location.findUnique({ where: { id: input.locationId } });
    if (!location?.isActive)
      throw new AppError("VALIDATION", "สถานที่นี้ไม่เปิดใช้งาน", {
        locationId: "สถานที่นี้ไม่เปิดใช้งาน",
      });
  }
  if (input.onlineLocationId !== null && input.onlineLocationId !== current?.onlineLocationId) {
    const online = await db.location.findUnique({ where: { id: input.onlineLocationId } });
    if (!online?.isActive || !online.isOnline)
      throw new AppError("VALIDATION", "ช่องทางออนไลน์นี้ไม่เปิดใช้งาน", {
        onlineLocationId: "ช่องทางออนไลน์นี้ไม่เปิดใช้งาน",
      });
  }
}

export function requireStaff(actor: Actor) {
  if (actor.id === null) throw new AppError("UNAUTHENTICATED", "กรุณาเข้าสู่ระบบ");
  if (!isStaff(actor)) throw new AppError("FORBIDDEN", "คุณไม่มีสิทธิ์ทำรายการนี้");
}

export function requireAdmin(actor: Actor) {
  requireStaff(actor);
  if (!isAdmin(actor)) throw new AppError("FORBIDDEN", "เฉพาะผู้ดูแลระบบเท่านั้น");
}

function requireUnit(actor: Actor, unitId: number) {
  if (!canManageUnit(actor, unitId))
    throw new AppError("FORBIDDEN", "คุณไม่ได้สังกัดงานกิจกรรมนี้");
}

function requireReviewable(status: BookingStatus) {
  if (status !== "PENDING" && status !== "REVISION")
    throw new AppError("INVALID_STATE", "สถานะของคำขอเปลี่ยนไปแล้ว กรุณาตรวจสอบอีกครั้ง");
}
