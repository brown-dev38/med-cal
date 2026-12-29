// Creates the first administrator, or lets a locked-out one back in with a new password.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { PrismaClient } from "../generated/prisma/client";
import { ROLE_LABEL } from "../lib/labels";
import { ROLE_CODES } from "../lib/types";

const input = z
  .tuple([z.string().trim().toLowerCase().max(191).pipe(z.email()), z.string().trim().min(1).max(150)])
  .safeParse(process.argv.slice(2));
if (!input.success) {
  console.error('วิธีใช้: npm run admin:create -- อีเมล "ชื่อ-สกุล"');
  process.exit(1);
}
const [email, fullName] = input.data;
const db = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

async function main() {
  // Generated rather than typed, so it never lands in the command history.
  const password = randomBytes(12).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);
  const created = await db.$transaction(async (tx) => {
    for (const code of ROLE_CODES)
      await tx.role.upsert({ where: { code }, create: { code, name: ROLE_LABEL[code] }, update: {} });
    const existing = await tx.user.findUnique({ where: { email } });
    const role = { connect: { code: "ADMIN" } };
    const user = await tx.user.upsert({
      where: { email },
      create: { email, fullName, passwordHash, role },
      update: { passwordHash, isActive: true, role, sessionVersion: { increment: 1 } },
    });
    await tx.auditLog.create({
      data: {
        action: existing ? "UPDATE" : "CREATE",
        entityType: "USER",
        entityId: user.id,
        label: user.fullName,
        actorName: "สคริปต์ admin:create",
        changes: [{ field: "password", from: null, to: "changed" }],
      },
    });
    return !existing;
  });
  console.log(created ? "สร้างผู้ดูแลระบบแล้ว" : "ตั้งรหัสผ่านใหม่ให้บัญชีเดิมและให้สิทธิ์ผู้ดูแลระบบแล้ว");
  console.log(`อีเมล: ${email}\nรหัสผ่านชั่วคราว: ${password}`);
  console.log('เข้าสู่ระบบแล้วเปลี่ยนรหัสผ่านทันทีที่เมนู "บัญชีของฉัน"');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
