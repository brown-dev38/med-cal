import { afterAll, beforeEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import { deleteHoliday, getMasterData, listHolidays, saveHoliday } from "@/lib/master-data";
import type { Actor } from "@/lib/types";

let admin: Actor;
const officer: Actor = { id: 2, role: "OFFICER", unitIds: [] };
const day = { date: "2030-05-06", name: "วันหยุดทดสอบ" };

beforeEach(async () => {
  await db.holiday.deleteMany();
  // The audit log refers to a real user.
  const role = { connectOrCreate: { where: { code: "ADMIN" }, create: { code: "ADMIN", name: "x" } } };
  const user = await db.user.create({
    data: { email: `h${Date.now()}${Math.random()}@test.local`, fullName: "x", passwordHash: "x", role },
  });
  admin = { id: user.id, role: "ADMIN", unitIds: [] };
});
afterAll(() => db.$disconnect());

it("lets an administrator add, change and delete a holiday that everyone sees", async () => {
  await saveHoliday(admin, null, day);
  const [saved] = (await getMasterData()).holidays;
  expect(saved).toMatchObject(day);
  await saveHoliday(admin, saved.id, { ...day, date: "2030-05-07" });
  expect(await listHolidays(admin)).toEqual([{ ...saved, date: "2030-05-07" }]);
  await deleteHoliday(admin, saved.id);
  expect(await listHolidays(admin)).toEqual([]);
});

it("refuses a second holiday on the same day", async () => {
  await saveHoliday(admin, null, day);
  await expect(saveHoliday(admin, null, day)).rejects.toMatchObject({ code: "VALIDATION" });
});

it("refuses everyone else", async () => {
  await expect(saveHoliday(officer, null, day)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteHoliday(officer, 1)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(listHolidays(officer)).rejects.toMatchObject({ code: "FORBIDDEN" });
});
