import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { writeAudit } from "./audit";
import { requireStaff } from "./bookings";
import { db } from "./db";
import { AppError } from "./errors";
import { canEditBooking, canViewBooking } from "./permissions";
import type { Actor, AttachmentDto } from "./types";
import { MAX_FILE_SIZE, MAX_FILES } from "./upload-limits";

const uploadDir = () => path.join(process.cwd(), "storage", "uploads");

export async function addAttachment(
  actor: Actor,
  bookingId: number,
  file: File,
): Promise<AttachmentDto> {
  requireStaff(actor);
  const booking = await editableBooking(actor, bookingId);

  if (file.size > MAX_FILE_SIZE) throw new AppError("VALIDATION", "ไฟล์มีขนาดเกิน 10 MB");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (file.type !== "application/pdf" || bytes.subarray(0, 5).toString("latin1") !== "%PDF-")
    throw new AppError("VALIDATION", "รองรับเฉพาะไฟล์ PDF");

  const filePath = `${randomUUID()}.pdf`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), filePath), bytes, { flag: "wx" });
  try {
    return await db.$transaction(async (tx) => {
      // Holding the booking row keeps parallel uploads from exceeding the limit.
      await tx.$queryRaw`SELECT id FROM activity_bookings WHERE id = ${bookingId} FOR UPDATE`;
      if ((await tx.bookingAttachment.count({ where: { bookingId } })) >= MAX_FILES)
        throw new AppError("VALIDATION", `แนบไฟล์ได้ไม่เกิน ${MAX_FILES} ไฟล์`);
      const row = await tx.bookingAttachment.create({
        data: {
          bookingId,
          fileName: file.name.slice(0, 255),
          filePath,
          mimeType: "application/pdf",
          fileSize: bytes.length,
          uploadedById: actor.id!,
        },
      });
      await writeAudit(tx, actor.id, {
        action: "ATTACH", entityType: "BOOKING", entityId: bookingId, label: booking.title,
        changes: [{ field: "attachment", from: null, to: row.fileName }],
      });
      return { id: row.id, fileName: row.fileName, fileSize: row.fileSize };
    }, { isolationLevel: "ReadCommitted" });
  } catch (error) {
    await removeFile(filePath);
    throw error;
  }
}

export async function readAttachment(actor: Actor, id: number) {
  if (actor.id === null) throw new AppError("UNAUTHENTICATED", "กรุณาเข้าสู่ระบบ");
  const row = await db.bookingAttachment.findUnique({ where: { id }, include: { booking: true } });
  if (!row || row.booking.deletedAt || !canViewBooking(actor, row.booking))
    throw new AppError("NOT_FOUND", "ไม่พบไฟล์นี้");
  const bytes = await readFile(path.join(uploadDir(), path.basename(row.filePath))).catch(() => {
    throw new AppError("NOT_FOUND", "ไม่พบไฟล์ในที่จัดเก็บ");
  });
  return { bytes, fileName: row.fileName };
}

export async function deleteAttachment(actor: Actor, id: number) {
  requireStaff(actor);
  const row = await db.bookingAttachment.findUnique({ where: { id } });
  if (!row) throw new AppError("NOT_FOUND", "ไม่พบไฟล์นี้");
  const booking = await editableBooking(actor, row.bookingId);
  await db.$transaction(async (tx) => {
    await tx.bookingAttachment.delete({ where: { id } });
    await writeAudit(tx, actor.id, {
      action: "DETACH", entityType: "BOOKING", entityId: row.bookingId, label: booking.title,
      changes: [{ field: "attachment", from: row.fileName, to: null }],
    });
  });
  await removeFile(row.filePath);
}

async function editableBooking(actor: Actor, bookingId: number) {
  const booking = await db.activityBooking.findFirst({ where: { id: bookingId, deletedAt: null } });
  if (!booking || !canViewBooking(actor, booking))
    throw new AppError("NOT_FOUND", "ไม่พบกิจกรรมนี้");
  if (!canEditBooking(actor, booking))
    throw new AppError("FORBIDDEN", "คุณไม่มีสิทธิ์แก้ไขกิจกรรมนี้");
  return booking;
}

const removeFile = (filePath: string) =>
  unlink(path.join(uploadDir(), path.basename(filePath))).catch((error) =>
    console.error("ลบไฟล์แนบไม่สำเร็จ", filePath, error),
  );
