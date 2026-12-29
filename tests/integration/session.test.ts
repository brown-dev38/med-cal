import bcrypt from "bcryptjs";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { updateAccount } from "@/lib/account";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveUser } from "@/lib/master-data";
import { createSession, destroySession } from "@/lib/session";
import type { Actor } from "@/lib/types";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));

let me: Actor & { id: number }, email: string;

beforeEach(async () => {
  process.env.SESSION_SECRET = "test-secret-".repeat(4);
  jar.clear();
  email = `s${Date.now()}${Math.random()}@test.local`;
  const role = await db.role.upsert({ where: { code: "ADMIN" }, create: { code: "ADMIN", name: "x" }, update: {} });
  const user = await db.user.create({
    data: { email, fullName: "ผู้ใช้", passwordHash: await bcrypt.hash("old-password", 4), roleId: role.id },
  });
  me = { id: user.id, role: "ADMIN", unitIds: [] };
  await createSession(user);
});
afterAll(() => db.$disconnect());

it("recognises its own session, and nothing after logging out", async () => {
  expect(await getCurrentUser()).toMatchObject({ id: me.id, email });
  await destroySession();
  expect(await getCurrentUser()).toBeNull();
});
it("rejects a tampered session", async () => {
  const [name, token] = [...jar][0];
  const [head, , signature] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: String(me.id), v: 0, exp: 9_999_999_999 }));
  jar.set(name, `${head}.${forged.toString("base64url")}.${signature}`);
  expect(await getCurrentUser()).toBeNull();
});
it("a new password ends older sessions but keeps the one that changed it", async () => {
  const change = { email, fullName: "ผู้ใช้", currentPassword: "old-password", newPassword: "new-password" };
  const next = await updateAccount(me, change, "session-test");
  expect(await getCurrentUser()).toBeNull();
  await createSession(next!);
  expect(await getCurrentUser()).toMatchObject({ id: me.id });
});
it("changing only the name keeps every session", async () => {
  expect(await updateAccount(me, { email, fullName: "ชื่อใหม่" }, "session-test")).toBeNull();
  expect(await getCurrentUser()).toMatchObject({ fullName: "ชื่อใหม่" });
});
it("ends when an admin resets the password or disables the account", async () => {
  // Another admin must remain, whatever other tests left behind.
  const role = await db.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
  await db.user.create({ data: { email: `b${email}`, fullName: "x", passwordHash: "x", roleId: role.id } });
  const input = { email, fullName: "ผู้ใช้", role: "ADMIN" as const, allUnits: false, unitIds: [] };
  await saveUser(me, me.id, { ...input, isActive: false });
  expect(await getCurrentUser()).toBeNull();
  await saveUser(me, me.id, { ...input, isActive: true });
  expect(await getCurrentUser()).not.toBeNull();
  await saveUser(me, me.id, { ...input, isActive: true, password: "reset-password" });
  expect(await getCurrentUser()).toBeNull();
});
