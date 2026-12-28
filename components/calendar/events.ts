import { dateKey } from "@/lib/time";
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
