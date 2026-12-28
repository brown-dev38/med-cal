import { AppError } from "./errors";
import type { BookingStatus } from "./types";

export type SaveIntent = "draft" | "submit";

interface Schedule {
  startAt: Date;
  endAt: Date;
  locationId: number;
}

export const scheduleChanged = (a: Schedule, b: Schedule) =>
  a.startAt.getTime() !== b.startAt.getTime() ||
  a.endAt.getTime() !== b.endAt.getTime() ||
  a.locationId !== b.locationId;

/** Status after an edit, including the re-approval rule for approved bookings. */
export function statusAfterEdit(
  current: BookingStatus,
  intent: SaveIntent,
  changed: boolean,
): BookingStatus {
  if (current === "CANCELLED")
    throw new AppError("INVALID_STATE", "กิจกรรมนี้ถูกยกเลิกแล้ว ไม่สามารถแก้ไขได้");
  if (intent === "draft") {
    if (current !== "DRAFT")
      throw new AppError("INVALID_STATE", "คำขอที่ส่งแล้วบันทึกกลับเป็นร่างไม่ได้");
    return "DRAFT";
  }
  return current === "APPROVED" && !changed ? "APPROVED" : "PENDING";
}
