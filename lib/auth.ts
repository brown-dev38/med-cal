import "server-only";
import bcrypt from "bcryptjs";
import { connection } from "next/server";
import { cache } from "react";
import { writeAudit } from "./audit";
import { db } from "./db";
import { AppError } from "./errors";
import { startAttempt } from "./login-limiter";
import { readSession, type SessionKey } from "./session";
import type { Actor, RoleCode, SessionUser } from "./types";

export const GUEST: Actor = { id: null, role: "VIEWER", unitIds: [] };

/** Role, units and is_active are re-read on every request, so changes apply at once. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Cookies alone are readable while a link is prefetched, which is too early for "today" and tokens.
  await connection();
  const session = await readSession();
  if (!session?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.id },
    include: { role: true, units: true },
  });
  if (!user?.isActive || user.sessionVersion !== session.sessionVersion) return null;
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

const DUMMY_HASH = bcrypt.hashSync("no-such-user", 12);

/** Checks a login and records the outcome. Blocked attempts are not logged, so they cannot flood it. */
export async function signIn(email: string, password: string, client: string) {
  let user: SessionKey;
  try {
    user = await verifyCredentials(email, password, client);
  } catch (error) {
    if (error instanceof AppError && error.code === "UNAUTHENTICATED")
      await writeAudit(db, null, { action: "LOGIN_FAILED", entityType: "USER", label: email });
    throw error;
  }
  await writeAudit(db, user.id, {
    action: "LOGIN", entityType: "USER", entityId: user.id, label: email,
  });
  return user;
}

/** `client` identifies the caller (IP), so one person cannot lock out another. */
export async function verifyCredentials(
  email: string,
  password: string,
  client: string,
): Promise<SessionKey> {
  const succeeded = startAttempt(client, email);
  if (!succeeded)
    throw new AppError("RATE_LIMITED", "ลองเข้าสู่ระบบผิดหลายครั้ง กรุณารอ 10 นาทีแล้วลองใหม่");

  const user = await db.user.findUnique({ where: { email } });
  // Always hash, so response time does not reveal whether the account exists.
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches || !user.isActive)
    throw new AppError("UNAUTHENTICATED", "อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  succeeded();
  return { id: user.id, sessionVersion: user.sessionVersion };
}
