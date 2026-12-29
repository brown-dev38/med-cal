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

/**
 * Prepares `others` and returns a lookup of what clashes with a booking. Each lookup only visits
 * bookings of the same room around the same time, so a long list stays fast.
 */
export function conflictFinder<T extends Slot>(others: T[]): (target: Slot) => T[] {
  const rooms = new Map<number, { slot: T; start: number; latestEnd: number }[]>();
  for (const slot of others.toSorted((a, b) => a.startAt.getTime() - b.startAt.getTime())) {
    if (!OCCUPYING.includes(slot.status)) continue;
    const room = rooms.get(slot.locationId) ?? [];
    // The latest end so far only grows, which makes it searchable even when bookings overlap.
    const latestEnd = Math.max(slot.endAt.getTime(), room.at(-1)?.latestEnd ?? 0);
    room.push({ slot, start: slot.startAt.getTime(), latestEnd });
    rooms.set(slot.locationId, room);
  }

  return (target) => {
    if (target.isOnline || !OCCUPYING.includes(target.status)) return [];
    const room = rooms.get(target.locationId) ?? [];
    const [start, end] = [target.startAt.getTime(), target.endAt.getTime()];
    let low = 0;
    for (let high = room.length; low < high; ) {
      const middle = (low + high) >> 1;
      if (room[middle].latestEnd > start) high = middle;
      else low = middle + 1;
    }
    const found: T[] = [];
    for (let i = low; i < room.length && room[i].start < end; i++) {
      const { slot } = room[i];
      if (slot.id !== target.id && overlaps(target, slot)) found.push(slot);
    }
    return found;
  };
}

export const hasHard = (items: { status: BookingStatus }[]) =>
  items.some((i) => i.status === "APPROVED");
