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

interface Owned {
  activityUnitId: number;
  createdById: number;
}

/** Officers only change what they created themselves, while they still belong to its unit. */
export const canChangeBooking = (a: Actor, b: Owned) =>
  isAdmin(a) || (b.createdById === a.id && canManageUnit(a, b.activityUnitId));

export const canEditBooking = (a: Actor, b: Owned & { status: BookingStatus }) =>
  b.status !== "CANCELLED" && canChangeBooking(a, b);

/** Officers may withdraw their own requests until these are approved. */
export const canCancelBooking = (a: Actor, b: Owned & { status: BookingStatus }) =>
  canEditBooking(a, b) && (isAdmin(a) || b.status !== "APPROVED");

export const canReviewBooking = (a: Actor, b: { status: BookingStatus }) =>
  isAdmin(a) && (b.status === "PENDING" || b.status === "REVISION");
