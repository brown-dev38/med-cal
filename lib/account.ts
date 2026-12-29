import "server-only";
import bcrypt from "bcryptjs";
import { verifyCredentials } from "./auth";
import { db } from "./db";
import { AppError } from "./errors";
import { unique } from "./master-data";
import { accountSchema, type AccountInput } from "./schemas";
import type { Actor } from "./types";

/** Changes the caller's own account. `client` is the IP used to limit password guesses. */
export async function updateAccount(actor: Actor, payload: AccountInput, client: string) {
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
  await unique({ email: "อีเมลนี้มีผู้ใช้แล้ว" }, () =>
    db.user.update({
      where: { id: user.id },
      data: { email, fullName, ...(passwordHash ? { passwordHash } : {}) },
    }),
  );
}

const wrongPassword = (message: string) =>
  new AppError("VALIDATION", message, { currentPassword: message });
