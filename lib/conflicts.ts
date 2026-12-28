import type { BookingStatus } from "./types";

/** Statuses that occupy a room. Drafts are private and do not. */
export const OCCUPYING: BookingStatus[] = ["APPROVED", "PENDING", "REVISION"];

export const overlaps = (
  a: { startAt: Date; endAt: Date },
  b: { startAt: Date; endAt: Date },
) => a.startAt < b.endAt && a.endAt > b.startAt;

export interface Slot {
  id: number;
  locationId: number;
  startAt: Date;
  endAt: Date;
  status: BookingStatus;
  isOnline: boolean;
}

export function findConflicts<T extends Slot>(target: Slot, others: T[]): T[] {
  if (target.isOnline || !OCCUPYING.includes(target.status)) return [];
  return others.filter(
    (o) =>
      o.id !== target.id &&
      o.locationId === target.locationId &&
      OCCUPYING.includes(o.status) &&
      overlaps(target, o),
  );
}

export const hasHard = (items: { status: BookingStatus }[]) =>
  items.some((i) => i.status === "APPROVED");
