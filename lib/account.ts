import "server-only";
import bcrypt from "bcryptjs";
import { writeAudit } from "./audit";
import { diffValues } from "./audit-diff";
import { verifyCredentials } from "./auth";
import { db } from "./db";
import { AppError } from "./errors";
import { unique } from "./master-data";
import { accountSchema, type AccountInput } from "./schemas";
import type { SessionKey } from "./session";
import type { Actor } from "./types";

/**
 * Changes the caller's own account. `client` is the IP used to limit password guesses.
 * A new password ends every session, so it returns what the caller needs to stay signed in.
 */
export async function updateAccount(
  actor: Actor,
  payload: AccountInput,
  client: string,
): Promise<SessionKey | null> {
  if (actor.id === null) throw new AppError("UNAUTHENTICATED", "กรุณาเข้าสู่ระบบ");
  const { email, fullName, currentPassword, newPassword } = accountSchema.parse(payload);
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } });

  if (email !== user.email || newPassword) {
    if (!currentPassword) throw wrongPassword("กรุณาระบุรหัสผ่านปัจจุบัน");
    try {
      await verifyCredentials(user.email, currentPassword, client);
    } catch (error) {
      if (error instanceof AppError && error.code === "UNAUTHENTICATED")
        throw wrongPassword("รหัสผ่านปัจจุบันไม่ถูกต้อง");
      throw error;
    }
  }
  const passwordHash = newPassword && (await bcrypt.hash(newPassword, 12));
  let session: SessionKey | null = null;
  await unique({ email: "อีเมลนี้มีผู้ใช้แล้ว" }, () =>
    db.$transaction(async (tx) => {
      const { id, sessionVersion } = await tx.user.update({
        where: { id: user.id },
        data: {
          email,
          fullName,
          ...(passwordHash ? { passwordHash, sessionVersion: { increment: 1 } } : {}),
        },
      });
      if (passwordHash) session = { id, sessionVersion };
      await writeAudit(tx, user.id, {
        action: "UPDATE", entityType: "USER", entityId: user.id, label: fullName,
        changes: diffValues(
          { fullName: user.fullName, email: user.email },
          { fullName, email, password: passwordHash ? "changed" : null },
        ),
      });
    }),
  );
  return session;
}

const wrongPassword = (message: string) =>
  new AppError("VALIDATION", message, { currentPassword: message });
