import bcrypt from "bcryptjs";
import { afterAll, beforeEach, expect, it } from "vitest";
import { updateAccount } from "@/lib/account";
import { verifyCredentials } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/types";

const ip = "test";
let me: Actor & { id: number }, email: string, taken: string;

beforeEach(async () => {
  const stamp = `${Date.now()}${Math.random()}`;
  [email, taken] = [`me${stamp}@test.local`, `other${stamp}@test.local`];
  const role = await db.role.upsert({ where: { code: "VIEWER" }, create: { code: "VIEWER", name: "x" }, update: {} });
  const passwordHash = await bcrypt.hash("old-password", 4);
  const add = (mail: string) =>
    db.user.create({ data: { email: mail, fullName: "เดิม", passwordHash, roleId: role.id } });
  me = { id: (await add(email)).id, role: "VIEWER", unitIds: [] };
  await add(taken);
});
afterAll(() => db.$disconnect());

it("changes the name without a password, and never the role", async () => {
  const before = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  const extra = { role: "ADMIN", allUnits: true, isActive: false };
  await updateAccount(me, { email, fullName: "ใหม่", ...extra }, ip);
  expect(await db.user.findUnique({ where: { id: me.id } })).toEqual({
    ...before, fullName: "ใหม่", updatedAt: expect.any(Date),
  });
});
it("needs the current password to change the email or password", async () => {
  const wrong = { code: "VALIDATION", fieldErrors: { currentPassword: expect.any(String) } };
  const next = { email, fullName: "x", newPassword: "new-password" };
  await expect(updateAccount(me, next, ip)).rejects.toMatchObject(wrong);
  await expect(updateAccount(me, { ...next, currentPassword: "nope" }, ip)).rejects.toMatchObject(wrong);
  await expect(updateAccount(me, { email: `x${email}`, fullName: "x" }, ip)).rejects.toMatchObject(wrong);
  await updateAccount(me, { ...next, currentPassword: "old-password" }, ip);
  expect(await verifyCredentials(email, "new-password", ip)).toEqual({ id: me.id, sessionVersion: 1 });
  await expect(verifyCredentials(email, "old-password", ip)).rejects.toThrow();
});
it("rejects visitors and emails already in use", async () => {
  await expect(updateAccount({ ...me, id: null }, { email, fullName: "x" }, ip))
    .rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  await expect(updateAccount(me, { email: taken, fullName: "x", currentPassword: "old-password" }, ip))
    .rejects.toMatchObject({ code: "VALIDATION", fieldErrors: { email: expect.any(String) } });
});
