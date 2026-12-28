import { describe, expect, it } from "vitest";
import { agendaPages } from "@/lib/agenda";
import { fromLocal } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

let n = 0;
const booking = (start: [string, string?], end: [string, string?], isAllDay = false) =>
  ({
    id: ++n, isAllDay,
    startAt: fromLocal(...start).toISOString(), endAt: fromLocal(...end).toISOString(),
  }) as BookingDto;
const at = (time: string, day = "2026-12-24") => fromLocal(day, time).getTime();
const ids = (items: { booking: BookingDto }[]) => items.map((i) => i.booking.id);

describe("agendaPages", () => {
  it("switches phase exactly at the start and end", () => {
    const b = booking(["2026-12-24", "09:00"], ["2026-12-24", "12:00"]);
    const phase = (time: string) => agendaPages([b], at(time))[0].today[0].phase;
    expect(["08:59", "09:00", "11:59", "12:00"].map(phase)).toEqual(["later", "now", "now", "done"]);
  });
  it("keeps multi-day events on every day, and puts all-day events first", () => {
    const timed = booking(["2026-12-24", "08:00"], ["2026-12-24", "09:00"]);
    const camp = booking(["2026-12-23"], ["2026-12-26"], true);
    expect(ids(agendaPages([timed, camp], at("10:00"))[0].today)).toEqual([camp.id, timed.id]);
    expect(ids(agendaPages([camp], at("23:59", "2026-12-25"))[0].today)).toEqual([camp.id]);
    expect(agendaPages([camp], at("00:00", "2026-12-26"))).toEqual([{ today: [], upcoming: [] }]);
  });
  it("fills spare room with the next events in order, never past ones", () => {
    const past = booking(["2026-12-20", "09:00"], ["2026-12-20", "10:00"]);
    const today = booking(["2026-12-24", "09:00"], ["2026-12-24", "10:00"]);
    const next = [28, 26, 27].map((d) => booking([`2026-12-${d}`, "09:00"], [`2026-12-${d}`, "10:00"]));
    const [page] = agendaPages([past, ...next, today], at("08:00"), undefined, 3);
    expect(ids(page.today)).toEqual([today.id]);
    expect(ids(page.upcoming)).toEqual([next[1].id, next[2].id]);
  });
  it("shows only the chosen day when it is not today", () => {
    const today = booking(["2026-12-24", "09:00"], ["2026-12-24", "10:00"]);
    const past = booking(["2026-12-20", "09:00"], ["2026-12-20", "10:00"]);
    const next = booking(["2026-12-28", "09:00"], ["2026-12-28", "10:00"]);
    const show = (day: string) => agendaPages([today, past, next], at("09:30"), day)[0];
    expect(show("2026-12-20")).toEqual({ today: [{ booking: past, phase: "done" }], upcoming: [] });
    expect(show("2026-12-28")).toEqual({ today: [{ booking: next, phase: "later" }], upcoming: [] });
    expect(show("2026-12-27")).toEqual({ today: [], upcoming: [] });
    expect(ids(show("2026-12-24").upcoming)).toEqual([next.id]);
  });
  it("splits a busy day into pages without losing any", () => {
    const many = Array.from({ length: 8 }, () => booking(["2026-12-24", "09:00"], ["2026-12-24", "10:00"]));
    const pages = agendaPages(many, at("08:00"), undefined, 6);
    expect(pages.map((p) => p.today.length)).toEqual([6, 2]);
    expect(pages.flatMap((p) => ids(p.today))).toEqual(many.map((b) => b.id));
  });
});
