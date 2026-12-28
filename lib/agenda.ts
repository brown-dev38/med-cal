import { dateKey, occursOn } from "./time";
import type { BookingDto } from "./types";

export const AGENDA_SLOTS = 6;

export interface AgendaItem {
  booking: BookingDto;
  phase: "done" | "now" | "later";
}

export interface AgendaPage {
  /** Activities on the day being shown. */
  today: AgendaItem[];
  upcoming: AgendaItem[];
}

function phaseAt(b: BookingDto, now: number): AgendaItem["phase"] {
  if (Date.parse(b.endAt) <= now) return "done";
  return Date.parse(b.startAt) <= now ? "now" : "later";
}

/**
 * The agenda of `day`, with progress measured at `now`. What is next is only listed for today.
 * Splits bookings into screens of at most `slots` cards. The day itself comes first and
 * spare room goes to what is next; a busy day gets as many screens as it needs.
 */
export function agendaPages(
  bookings: BookingDto[],
  now: number,
  day = dateKey(new Date(now)),
  slots = AGENDA_SLOTS,
): AgendaPage[] {
  const items = [...bookings]
    .sort((a, b) => a.startAt.localeCompare(b.startAt) || a.id - b.id)
    .map((booking) => ({ booking, phase: phaseAt(booking, now) }));
  const today = items
    .filter((i) => occursOn(i.booking, day))
    .sort((a, b) => Number(b.booking.isAllDay) - Number(a.booking.isAllDay));
  const upcoming =
    day === dateKey(new Date(now)) ? items.filter((i) => dateKey(i.booking.startAt) > day) : [];

  if (today.length <= slots) return [{ today, upcoming: upcoming.slice(0, slots - today.length) }];
  const pages: AgendaPage[] = [];
  for (let i = 0; i < today.length; i += slots)
    pages.push({ today: today.slice(i, i + slots), upcoming: [] });
  return pages;
}
