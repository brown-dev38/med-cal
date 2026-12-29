import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  approveBooking, cancelBooking, checkBookingConflicts, createBooking, getBookingDetail,
  getBookings, getQueue, rejectBooking, requestRevision, updateBooking,
} from "@/lib/bookings";
import { db } from "@/lib/db";
import { saveUser } from "@/lib/master-data";
import type { BookingInput } from "@/lib/schemas";
import { fromLocal } from "@/lib/time";
import type { Actor } from "@/lib/types";

const guest: Actor = { id: null, role: "VIEWER", unitIds: [] };
let admin: Actor, officer: Actor, other: Actor;
let input: BookingInput;
let online: number;

beforeEach(async () => {
  await db.bookingAttachment.deleteMany();
  await db.activityBooking.deleteMany();
  await db.userActivityUnit.deleteMany();
  await db.user.deleteMany();
  await db.role.deleteMany();
  await db.activityUnit.deleteMany();
  await db.location.deleteMany();

  await db.role.createMany({ data: ["ADMIN", "OFFICER", "VIEWER"].map((code) => ({ code, name: code })) });
  const units = await Promise.all(
    ["A", "B"].map((code) => db.activityUnit.create({ data: { code, name: code, colorHex: "#2563eb" } })),
  );
  const room = await db.location.create({ data: { name: "Room" } });
  online = (await db.location.create({ data: { name: "Zoom", isOnline: true } })).id;
  const actor = async (role: "ADMIN" | "OFFICER", name: string, unitIds: number[]): Promise<Actor> => {
    const user = await db.user.create({
      data: {
        email: `${name}@test.local`, fullName: name, passwordHash: "x",
        role: { connect: { code: role } },
        units: { create: unitIds.map((activityUnitId) => ({ activityUnitId })) },
      },
    });
    return { id: user.id, role, unitIds };
  };
  admin = await actor("ADMIN", "admin", []);
  officer = await actor("OFFICER", "officer", [units[0].id]);
  other = await actor("OFFICER", "other", [units[1].id]);
  input = {
    title: "ประชุม", activityUnitId: units[0].id, locationId: room.id, onlineLocationId: null, meetingUrl: "",
    startDate: "2026-12-24", endDate: "2026-12-24", startTime: "09:00", endTime: "12:00",
    isAllDay: false, description: "", intent: "submit",
  };
});
afterAll(() => db.$disconnect());

const range = { start: fromLocal("2026-12-01"), end: fromLocal("2027-01-01") };
const status = async (id: number) => (await db.activityBooking.findUniqueOrThrow({ where: { id } })).status;

describe("visibility", () => {
  it("forces viewers to approved bookings whatever they ask for", async () => {
    const { id } = await createBooking(officer, input);
    expect(await getBookings(guest, { ...range, statuses: ["PENDING"] })).toEqual([]);
    await expect(getBookingDetail(guest, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await approveBooking(admin, id);
    expect(await getBookings(guest, range)).toHaveLength(1);
    expect(await getBookings(guest, { ...range, statuses: ["PENDING"] })).toEqual([]);
  });
  it("stores instants that read back unchanged", async () => {
    const { id } = await createBooking(officer, input);
    expect((await getBookingDetail(officer, id)).startAt).toBe("2026-12-24T02:00:00.000Z");
    const [raw] = await db.$queryRaw<{ s: string }[]>`
      SELECT DATE_FORMAT(start_at, '%Y-%m-%d %H:%i') s FROM activity_bookings WHERE id = ${id}`;
    expect(raw.s).toBe("2026-12-24 02:00");
  });
  it("adds an online channel without freeing the room or needing re-approval", async () => {
    const { id } = await createBooking(officer, input);
    await approveBooking(admin, id);
    const meetingUrl = "https://zoom.us/j/1";
    await updateBooking(officer, id, { ...input, onlineLocationId: online, meetingUrl });
    expect(await getBookings(officer, range)).toMatchObject([{ status: "APPROVED", meetingUrl }]);
    // Visitors see the channel but not the link.
    const seen = { onlineLocation: { name: "Zoom" }, meetingUrl: null };
    expect(await getBookings(guest, range)).toMatchObject([seen]);
    expect(await getBookingDetail(guest, id)).toMatchObject(seen);
    await createBooking(officer, input);
    expect((await getBookingDetail(admin, id)).conflicts).toHaveLength(1);
  });
  it("only accepts online locations as the online channel", async () => {
    await expect(createBooking(officer, { ...input, onlineLocationId: input.locationId }))
      .rejects.toMatchObject({ code: "VALIDATION", fieldErrors: { onlineLocationId: expect.any(String) } });
  });
  it("hides drafts from other units", async () => {
    await createBooking(officer, { ...input, intent: "draft" });
    expect(await getBookings(officer, range)).toHaveLength(1);
    expect(await getBookings(other, range)).toHaveLength(0);
  });
  it("filters by unit, status and search", async () => {
    await createBooking(officer, input);
    expect(await getBookings(admin, { ...range, unitIds: [] })).toHaveLength(0);
    expect(await getBookings(admin, { ...range, unitIds: [input.activityUnitId], statuses: ["PENDING"], search: "ชุม" })).toHaveLength(1);
    expect(await getBookings(admin, { ...range, search: "ไม่มี" })).toHaveLength(0);
  });
  it("shows admins the review queue and officers their own requests", async () => {
    await createBooking(officer, input);
    expect(await getQueue(admin)).toHaveLength(1);
    expect(await getQueue(officer)).toHaveLength(1);
    expect(await getQueue(other)).toHaveLength(0);
    await expect(getQueue(guest)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });
});

describe("authorisation", () => {
  it("rejects guests, foreign units and officer approvals", async () => {
    await expect(createBooking(guest, input)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(createBooking(other, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const { id } = await createBooking(officer, input);
    await expect(updateBooking(other, id, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(cancelBooking(other, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const colleague = { ...other, unitIds: officer.unitIds };
    await expect(updateBooking(colleague, id, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(cancelBooking(colleague, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await getBookingDetail(colleague, id)).toMatchObject({ canEdit: false, canCancel: false });
    await updateBooking(admin, id, input);
    await expect(approveBooking(officer, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateBooking(officer, id, { ...input, activityUnitId: other.unitIds[0] }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("lets officers cancel their own drafts and pending requests", async () => {
    for (const intent of ["draft", "submit"] as const) {
      const { id } = await createBooking(officer, { ...input, intent });
      await cancelBooking(officer, id);
      expect(await status(id)).toBe("CANCELLED");
    }
  });
  it("leaves approved bookings to admins, who can cancel once", async () => {
    const { id } = await createBooking(officer, input);
    await approveBooking(admin, id);
    await expect(cancelBooking(officer, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await status(id)).toBe("APPROVED");
    await cancelBooking(admin, id);
    expect(await status(id)).toBe("CANCELLED");
    await expect(cancelBooking(admin, id)).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
  it("keeps at least one active admin", async () => {
    const demote = { email: "admin@test.local", fullName: "a", role: "VIEWER" as const, isActive: true, allUnits: false, unitIds: [] };
    await expect(saveUser(admin, admin.id, demote)).rejects.toMatchObject({ code: "INVALID_STATE" });
    await expect(saveUser(admin, null, { ...demote, password: "password1" }))
      .rejects.toMatchObject({ code: "VALIDATION", fieldErrors: { email: expect.any(String) } });
  });
});

describe("workflow", () => {
  it("requires a note to send back or reject", async () => {
    const { id } = await createBooking(officer, input);
    await expect(requestRevision(admin, id, "  ")).rejects.toThrow();
    await expect(rejectBooking(admin, id, "")).rejects.toThrow();
    expect(await status(id)).toBe("PENDING");
    await requestRevision(admin, id, "แก้เวลา");
    expect(await status(id)).toBe("REVISION");
  });
  it("applies the re-approval rule", async () => {
    const { id } = await createBooking(officer, input);
    await approveBooking(admin, id);
    await updateBooking(officer, id, { ...input, title: "ชื่อใหม่" });
    expect(await status(id)).toBe("APPROVED");
    const result = await updateBooking(officer, id, { ...input, endTime: "13:00" });
    expect(result).toMatchObject({ status: "PENDING", needsReapproval: true });
    expect(await db.activityBooking.findUnique({ where: { id } }))
      .toMatchObject({ approvedById: null, approvedAt: null });
  });
});

describe("conflicts", () => {
  const check = (extra: object = {}) =>
    checkBookingConflicts(officer, {
      locationId: input.locationId, startAt: fromLocal("2026-12-24", "11:00"),
      endAt: fromLocal("2026-12-24", "13:00"), isAllDay: false, ...extra,
    });

  it("reports soft then hard conflicts, and skips itself and online rooms", async () => {
    const { id } = await createBooking(officer, input);
    expect(await check()).toMatchObject({ hasHardConflict: false, conflicts: [{ id }] });
    await approveBooking(admin, id);
    expect((await check()).hasHardConflict).toBe(true);
    expect((await check({ bookingId: id })).conflicts).toEqual([]);
    expect((await check({ locationId: online })).conflicts).toEqual([]);
    expect((await check({ startAt: fromLocal("2026-12-24", "12:00") })).conflicts).toEqual([]);
  });
  it("approves one, counts what still clashes, then blocks the other", async () => {
    const a = await createBooking(officer, input);
    const b = await createBooking(officer, { ...input, isAllDay: true });
    expect((await getBookingDetail(admin, a.id)).conflicts).toHaveLength(1);
    expect(await approveBooking(admin, a.id)).toMatchObject({ remainingConflicts: 1 });
    await expect(approveBooking(admin, b.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("allows overlapping online bookings", async () => {
    const zoom = { ...input, locationId: online };
    const a = await createBooking(officer, zoom);
    const b = await createBooking(officer, zoom);
    await approveBooking(admin, a.id);
    expect(await approveBooking(admin, b.id)).toMatchObject({ remainingConflicts: 0 });
  });
  it("lets exactly one of two simultaneous approvals through", async () => {
    for (let round = 0; round < 10; round++) {
      await db.activityBooking.deleteMany();
      const ids = [await createBooking(officer, input), await createBooking(officer, input)];
      const results = await Promise.allSettled(ids.map(({ id }) => approveBooking(admin, id)));
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results.find((r) => r.status === "rejected")?.reason).toMatchObject({ code: "CONFLICT" });
    }
  });
});
