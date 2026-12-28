import { addDays, dateKey, lastDateKey } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

/** Bookings as FullCalendar events. Its exclusive end date is what end_at already is. */
export const toEvents = (bookings: BookingDto[]) =>
  bookings.map((b) => ({
    id: String(b.id),
    title: b.title,
    allDay: b.isAllDay,
    start: b.isAllDay ? dateKey(b.startAt) : b.startAt,
    end: b.isAllDay ? dateKey(b.endAt) : b.endAt,
    extendedProps: { booking: b },
  }));

/** Bookings by every day they touch. */
export function byDay(bookings: BookingDto[]) {
  const days = new Map<string, BookingDto[]>();
  for (const b of bookings) {
    const last = lastDateKey(b.endAt);
    for (let key = dateKey(b.startAt); key <= last; key = addDays(key, 1)) {
      const list = days.get(key);
      if (list) list.push(b);
      else days.set(key, [b]);
    }
  }
  return days;
}
