import type { Actor, BookingStatus } from "./types";

export const isStaff = (a: Actor) => a.id !== null && a.role !== "VIEWER";
export const isAdmin = (a: Actor) => a.id !== null && a.role === "ADMIN";

export const canManageUnit = (a: Actor, unitId: number) =>
  isAdmin(a) || (a.id !== null && a.role === "OFFICER" && a.unitIds.includes(unitId));

export function canViewBooking(a: Actor, b: { status: BookingStatus; activityUnitId: number }) {
  if (b.status === "APPROVED") return true;
  if (!isStaff(a)) return false;
  return b.status === "DRAFT" ? canManageUnit(a, b.activityUnitId) : true;
}

export const canEditBooking = (a: Actor, b: { status: BookingStatus; activityUnitId: number }) =>
  b.status !== "CANCELLED" && canManageUnit(a, b.activityUnitId);

export const canReviewBooking = (a: Actor, b: { status: BookingStatus }) =>
  isAdmin(a) && (b.status === "PENDING" || b.status === "REVISION");
