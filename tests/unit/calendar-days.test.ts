import { describe, expect, it } from "vitest";
import { dayBackground, dayNumberColor, holidayMap } from "@/components/calendar/day-style";
import { byDay } from "@/components/calendar/events";
import { formatThaiYear, fromDateColumn, fromLocal, toDateColumn } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

describe("day colours", () => {
  // Saturday, Monday and Thursday.
  const holidays = holidayMap([{ id: 1, date: "2026-12-05", name: "a" }, { id: 2, date: "2026-12-07", name: "b" }]);
  it("shades weekends, and holidays differently even on a weekend", () => {
    expect(dayBackground("2026-12-05", holidays)).toBe("bg-rose-50");
    expect(dayBackground("2026-12-07", holidays)).toBe("bg-rose-50");
    expect(dayBackground("2026-12-12", holidays)).toContain("slate");
    expect(dayBackground("2026-12-13", holidays)).toContain("slate");
    expect(dayBackground("2026-12-10", holidays)).toBe("");
  });
  it("makes numbers red on Sundays and holidays only", () => {
    const red = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-12", "2026-12-14"].map(
      (key) => dayNumberColor(key, holidays) !== "",
    );
    expect(red).toEqual([true, true, true, false, false]);
  });
});

it("lists a booking on every day it touches, without its exclusive end", () => {
  const camp = {
    startAt: fromLocal("2026-12-31").toISOString(), endAt: fromLocal("2027-01-02").toISOString(),
  } as BookingDto;
  expect([...byDay([camp]).keys()]).toEqual(["2026-12-31", "2027-01-01"]);
});

it("keeps date columns on the same day, and shows Buddhist years", () => {
  expect(fromDateColumn(toDateColumn("2027-01-01"))).toBe("2027-01-01");
  expect(formatThaiYear("2027-01-01")).toBe("ปี 2570");
});
