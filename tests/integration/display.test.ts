import { NextRequest } from "next/server";
import { afterAll, expect, it } from "vitest";
import { GET } from "@/app/api/display/route";
import { db } from "@/lib/db";
import { fromLocal } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

afterAll(() => db.$disconnect());

it("shows public screens only approved bookings, without staff-only fields", async () => {
  const code = `D${Date.now()}`;
  const slot = { startAt: fromLocal("2030-01-05", "09:00"), endAt: fromLocal("2030-01-05", "10:00") };
  const role = await db.role.upsert({ where: { code: "OFFICER" }, create: { code: "OFFICER", name: "x" }, update: {} });
  const user = await db.user.create({ data: { email: `${code}@test.local`, fullName: code, passwordHash: "x", roleId: role.id } });
  const unit = await db.activityUnit.create({ data: { code, name: code, colorHex: "#2563eb" } });
  const room = await db.location.create({ data: { name: code } });
  for (const status of ["DRAFT", "PENDING", "REVISION", "APPROVED", "REJECTED", "CANCELLED"] as const)
    await db.activityBooking.create({
      data: { ...slot, title: status, status, adminNote: "secret", activityUnitId: unit.id, locationId: room.id, createdById: user.id },
    });

  const url = "http://x/api/display?start=2030-01-01T00:00:00Z&end=2030-02-01T00:00:00Z&statuses=PENDING,APPROVED";
  const response = await GET(new NextRequest(url));
  const { bookings }: { bookings: BookingDto[] } = await response.json();
  expect(bookings).toMatchObject([
    { title: "APPROVED", creatorName: code, adminNote: null, conflictCount: 0, canEdit: false, canReview: false },
  ]);
});
