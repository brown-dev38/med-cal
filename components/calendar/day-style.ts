import type { HolidayDto } from "@/lib/types";

/** Holiday names by YYYY-MM-DD. */
export type Holidays = ReadonlyMap<string, string>;

export const holidayMap = (list: HolidayDto[] = []): Holidays =>
  new Map(list.map((h) => [h.date, h.name]));

const weekday = (key: string) => new Date(`${key}T00:00:00Z`).getUTCDay();

/** Background of a day: public holidays first, then weekends. */
export function dayBackground(key: string, holidays: Holidays) {
  if (holidays.has(key)) return "bg-rose-50";
  return weekday(key) % 6 === 0 ? "bg-slate-100/70" : "";
}

/** Day numbers are red on Sundays and public holidays. */
export const dayNumberColor = (key: string, holidays: Holidays) =>
  holidays.has(key) || weekday(key) === 0 ? "text-red-600" : "";
