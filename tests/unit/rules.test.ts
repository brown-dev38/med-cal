import { describe, expect, it } from "vitest";
import { scheduleChanged, statusAfterEdit } from "@/lib/booking-rules";
import { conflictFinder, type Slot } from "@/lib/conflicts";
import { splitLinks } from "@/lib/links";
import { canCancelBooking, canEditBooking, canManageUnit, canReviewBooking, canViewBooking } from "@/lib/permissions";
import { bookingSchema } from "@/lib/schemas";
import { dateKey, formatDateSpan, fromLocal, lastDateKey, monthStart, occursOn, timeKey, toRange } from "@/lib/time";
import { BOOKING_STATUSES, type Actor, type BookingStatus } from "@/lib/types";

const form = { startDate: "2026-12-24", endDate: "2026-12-24", startTime: "09:00", endTime: "12:00", isAllDay: false };

describe("time", () => {
  it("converts Bangkok wall time to UTC and back", () => {
    const { startAt } = toRange(form);
    expect(startAt.toISOString()).toBe("2026-12-24T02:00:00.000Z");
    expect([dateKey(startAt), timeKey(startAt)]).toEqual(["2026-12-24", "09:00"]);
  });
  it("uses the Bangkok day, not the UTC day, early in the morning", () => {
    expect(dateKey("2026-12-23T18:00:00Z")).toBe("2026-12-24");
  });
  it("stores all-day events with an exclusive end", () => {
    const r = { ...toRange({ ...form, endDate: "2026-12-25", isAllDay: true }), isAllDay: true };
    expect(r.endAt).toEqual(fromLocal("2026-12-26"));
    expect(lastDateKey(r.endAt)).toBe("2026-12-25");
    expect(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"].map((d) => occursOn(r, d)))
      .toEqual([false, true, true, false]);
    expect(formatDateSpan(r)).toBe("24 ธันวาคม 2569 – 25 ธันวาคม 2569");
  });
  it("does not spill an event ending at midnight into the next day", () => {
    const r = { ...toRange({ ...form, endDate: "2026-12-25", endTime: "00:00" }), isAllDay: false };
    expect(occursOn(r, "2026-12-25")).toBe(false);
  });
  it("moves across year boundaries", () => {
    expect(monthStart("2026-12-24", 1)).toBe("2027-01-01");
    expect(monthStart("2026-01-31", -1)).toBe("2025-12-01");
  });
});

describe("conflicts", () => {
  let n = 0;
  const slot = (start: string, end: string, extra: Partial<Slot> = {}): Slot => ({
    id: ++n, locationId: 1, status: "PENDING", isOnline: false,
    startAt: fromLocal("2026-12-24", start), endAt: fromLocal("2026-12-24", end), ...extra,
  });
  const clashes = (a: Slot, b: Slot) => conflictFinder([a, b])(a).length === 1;

  it.each([
    ["09:00", "12:00", "12:00", "13:00", false],
    ["09:00", "12:00", "08:00", "09:00", false],
    ["09:00", "12:00", "11:59", "13:00", true],
    ["09:00", "12:00", "10:00", "11:00", true],
    ["10:00", "11:00", "09:00", "12:00", true],
  ])("%s-%s against %s-%s -> %s", (a, b, c, d, want) => {
    expect(clashes(slot(a, b), slot(c, d))).toBe(want);
  });
  it("all-day and multi-day ranges block times inside them", () => {
    const range = toRange({ ...form, startDate: "2026-12-23", endDate: "2026-12-25", isAllDay: true });
    expect(clashes(slot("09:00", "10:00"), slot("00:00", "00:00", range))).toBe(true);
  });
  it("ignores other rooms, online rooms and released statuses", () => {
    const a = slot("09:00", "12:00");
    expect(clashes(a, slot("09:00", "12:00", { locationId: 2 }))).toBe(false);
    expect(clashes({ ...a, isOnline: true }, slot("09:00", "12:00"))).toBe(false);
    for (const status of ["DRAFT", "REJECTED", "CANCELLED"] as const)
      expect(clashes(a, slot("09:00", "12:00", { status }))).toBe(false);
  });
});

describe("editing", () => {
  it("re-approves an approved booking only when the schedule changed", () => {
    expect(statusAfterEdit("APPROVED", "submit", true)).toBe("PENDING");
    expect(statusAfterEdit("APPROVED", "submit", false)).toBe("APPROVED");
  });
  it("resubmits returned requests and keeps drafts", () => {
    for (const s of ["DRAFT", "PENDING", "REVISION", "REJECTED"] as const)
      expect(statusAfterEdit(s, "submit", false)).toBe("PENDING");
    expect(statusAfterEdit("DRAFT", "draft", true)).toBe("DRAFT");
  });
  it("refuses cancelled bookings and turning a sent request into a draft", () => {
    expect(() => statusAfterEdit("CANCELLED", "submit", false)).toThrow();
    expect(() => statusAfterEdit("APPROVED", "draft", false)).toThrow();
  });
  it("detects time and location changes", () => {
    const a = { ...toRange(form), locationId: 1 };
    expect(scheduleChanged(a, { ...toRange(form), locationId: 1 })).toBe(false);
    expect(scheduleChanged(a, { ...a, locationId: 2 })).toBe(true);
    expect(scheduleChanged(a, { ...toRange({ ...form, endTime: "13:00" }), locationId: 1 })).toBe(true);
  });
});

describe("permissions", () => {
  const guest: Actor = { id: null, role: "VIEWER", unitIds: [] };
  const viewer: Actor = { id: 1, role: "VIEWER", unitIds: [10] };
  const officer: Actor = { id: 2, role: "OFFICER", unitIds: [10] };
  const admin: Actor = { id: 3, role: "ADMIN", unitIds: [] };
  const visible = (a: Actor, unit: number) =>
    BOOKING_STATUSES.filter((status: BookingStatus) => canViewBooking(a, { status, activityUnitId: unit }));

  it("limits viewers to approved bookings", () => {
    expect(visible(guest, 10)).toEqual(["APPROVED"]);
    expect(visible(viewer, 10)).toEqual(["APPROVED"]);
  });
  it("hides other units' drafts from officers", () => {
    expect(visible(officer, 10)).toEqual([...BOOKING_STATUSES]);
    expect(visible(officer, 11)).not.toContain("DRAFT");
    expect(visible(admin, 11)).toEqual([...BOOKING_STATUSES]);
  });
  it("limits writing to own units and reviewing to admins", () => {
    expect(canManageUnit(viewer, 10)).toBe(false);
    expect(canManageUnit(officer, 11)).toBe(false);
    expect(canEditBooking(officer, { status: "APPROVED", activityUnitId: 10, createdById: 2 })).toBe(true);
    expect(canEditBooking(officer, { status: "PENDING", activityUnitId: 10, createdById: 1 })).toBe(false);
    expect(canEditBooking(officer, { status: "PENDING", activityUnitId: 11, createdById: 2 })).toBe(false);
    expect(canEditBooking(admin, { status: "PENDING", activityUnitId: 10, createdById: 2 })).toBe(true);
    expect(canEditBooking(admin, { status: "CANCELLED", activityUnitId: 10, createdById: 3 })).toBe(false);
    expect(canReviewBooking(officer, { status: "PENDING" })).toBe(false);
    expect(canReviewBooking(admin, { status: "PENDING" })).toBe(true);
    expect(canReviewBooking(admin, { status: "APPROVED" })).toBe(false);
  });
});

describe("cancelling", () => {
  const owner: Actor = { id: 2, role: "OFFICER", unitIds: [10] };
  const allowed = (a: Actor) =>
    BOOKING_STATUSES.filter((status) => canCancelBooking(a, { status, activityUnitId: 10, createdById: 2 }));

  it("lets officers withdraw their own requests until approved", () => {
    expect(allowed(owner)).toEqual(["DRAFT", "PENDING", "REVISION", "REJECTED"]);
  });
  it("refuses colleagues, owners who left the unit, viewers and guests", () => {
    for (const a of [{ ...owner, id: 3 }, { ...owner, unitIds: [11] }, { ...owner, role: "VIEWER" as const }, { ...owner, id: null }])
      expect(allowed(a)).toEqual([]);
  });
  it("lets admins cancel anything not yet cancelled", () => {
    expect(allowed({ id: 9, role: "ADMIN", unitIds: [] })).toEqual(BOOKING_STATUSES.filter((s) => s !== "CANCELLED"));
  });
});

describe("splitLinks", () => {
  const links = (text: string) => splitLinks(text).filter((p) => p.isLink).map((p) => p.text);
  it("finds web links only and leaves the text unchanged", () => {
    const text = "Zoom (https://zoom.us/j/1?pwd=a.b).\nTeams <https://teams.microsoft.com/l/x%40y/0?c=%7b%7d>\njavascript:alert(1)";
    expect(links(text)).toEqual(["https://zoom.us/j/1?pwd=a.b", "https://teams.microsoft.com/l/x%40y/0?c=%7b%7d"]);
    expect(splitLinks(text).map((p) => p.text).join("")).toBe(text);
  });
});

describe("booking schema", () => {
  const input = { ...form, title: "ทดสอบ", activityUnitId: 1, locationId: 1, onlineLocationId: null, meetingUrl: "", description: "", intent: "submit" };
  const ok = (extra: object) => bookingSchema.safeParse({ ...input, ...extra }).success;
  it("validates dates, order and title", () => {
    expect(ok({})).toBe(true);
    expect(ok({ meetingUrl: " https://zoom.us/j/1?pwd=a " })).toBe(true);
    expect(ok({ meetingUrl: "เข้าร่วม\nhttps://zoom.us/j/1\nรหัส: 1234" })).toBe(true);
    for (const meetingUrl of ["javascript:alert(1)", "zoom.us/j/1", "https://"])
      expect(ok({ meetingUrl })).toBe(false);
    expect(ok({ title: "   " })).toBe(false);
    expect(ok({ endTime: "09:00" })).toBe(false);
    expect(ok({ endDate: "2026-12-23" })).toBe(false);
    expect(ok({ startDate: "2026-02-31", endDate: "2026-03-01" })).toBe(false);
    expect(ok({ endTime: "09:00", isAllDay: true })).toBe(true);
    expect(ok({ endTime: "08:00", endDate: "2026-12-25" })).toBe(true);
  });
});
