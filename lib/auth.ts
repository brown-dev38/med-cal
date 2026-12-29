import "server-only";
import bcrypt from "bcryptjs";
import { connection } from "next/server";
import { cache } from "react";
import { writeAudit } from "./audit";
import { db } from "./db";
import { AppError } from "./errors";
import { readSessionUserId } from "./session";
import type { Actor, RoleCode, SessionUser } from "./types";

export const GUEST: Actor = { id: null, role: "VIEWER", unitIds: [] };

/** Role, units and is_active are re-read on every request, so changes apply at once. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Cookies alone are readable while a link is prefetched, which is too early for "today" and tokens.
  await connection();
  const id = await readSessionUserId();
  if (!id) return null;
  const user = await db.user.findUnique({
    where: { id },
    include: { role: true, units: true },
  });
  if (!user?.isActive) return null;
  const unitIds = user.allUnits
    ? (await db.activityUnit.findMany({ select: { id: true } })).map((u) => u.id)
    : user.units.map((u) => u.activityUnitId);
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role.code as RoleCode,
    unitIds,
  };
});

export const getActor = async (): Promise<Actor> => (await getCurrentUser()) ?? GUEST;

const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; until: number }>();
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 12);

/** Checks a login and records the outcome. Blocked attempts are not logged, so they cannot flood it. */
export async function signIn(email: string, password: string, client: string) {
  let id: number;
  try {
    id = await verifyCredentials(email, password, client);
  } catch (error) {
    if (error instanceof AppError && error.code === "UNAUTHENTICATED")
      await writeAudit(db, null, { action: "LOGIN_FAILED", entityType: "USER", label: email });
    throw error;
  }
  await writeAudit(db, id, { action: "LOGIN", entityType: "USER", entityId: id, label: email });
  return id;
}

/** `client` identifies the caller (IP), so one person cannot lock out another. */
export async function verifyCredentials(email: string, password: string, client: string) {
  const now = Date.now();
  for (const [k, v] of failures) if (v.until < now) failures.delete(k);
  const attemptKey = `${client}|${email}`;
  if ((failures.get(attemptKey)?.count ?? 0) >= MAX_FAILURES)
    throw new AppError("RATE_LIMITED", "ลองเข้าสู่ระบบผิดหลายครั้ง กรุณารอ 10 นาทีแล้วลองใหม่");

  const user = await db.user.findUnique({ where: { email } });
  // Always hash, so response time does not reveal whether the account exists.
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches || !user.isActive) {
    failures.set(attemptKey, {
      count: (failures.get(attemptKey)?.count ?? 0) + 1,
      until: now + WINDOW_MS,
    });
    throw new AppError("UNAUTHENTICATED", "อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  }
  failures.delete(attemptKey);
  return user.id;
}
