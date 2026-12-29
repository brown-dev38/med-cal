import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import bcrypt from "bcryptjs";
import { PrismaClient, type BookingStatus } from "../generated/prisma/client";
import { addDays, monthStart, todayKey, toRange } from "../lib/time";

if (process.env.NODE_ENV === "production") throw new Error("ห้าม seed ข้อมูลตัวอย่างใน production");
const password = process.env.SEED_PASSWORD ?? "";
if (password.length < 8) throw new Error("ตั้ง SEED_PASSWORD อย่างน้อย 8 ตัวอักษรใน .env ก่อน");

const db = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

const ROLES = [
  ["ADMIN", "หัวหน้างานวิชาการ / ผู้ดูแลระบบ"],
  ["OFFICER", "เจ้าหน้าที่ประจำงาน"],
  ["VIEWER", "ผู้ชมทั่วไป / ผู้บริหาร"],
];
const UNITS = [
  ["STUDENT", "งานนิสิต", "#2563eb"],
  ["EVAL", "งานวัดผลประเมินผล", "#7c3aed"],
  ["REG", "งานทะเบียนและตารางสอน", "#0d9488"],
  ["QA", "งานประกันคุณภาพ", "#e11d48"],
];
const LOCATIONS: [string, number | null, boolean][] = [
  ["ห้องประชุมใหญ่ ชั้น 3", 200, false],
  ["ห้องประชุมย่อย B", 30, false],
  ["ห้องสอบคอมพิวเตอร์ 201", 80, false],
  ["ลานกิจกรรมอาคารคณะ", 300, false],
  ["ออนไลน์ (Zoom)", null, true],
];
const USERS: [string, string, string, string[]][] = [
  ["admin@example.com", "หัวหน้างานวิชาการ", "ADMIN", []],
  ["student@example.com", "เจ้าหน้าที่ (งานนิสิต)", "OFFICER", ["STUDENT"]],
  ["eval@example.com", "เจ้าหน้าที่ (งานวัดผล)", "OFFICER", ["EVAL"]],
  ["viewer@example.com", "ผู้บริหาร", "VIEWER", []],
];

interface Sample {
  title: string;
  unit: string;
  by: string;
  room: string;
  day: number;
  days?: number;
  time?: [string, string];
  status: BookingStatus;
  description: string;
  note?: string;
}
const [HALL, ROOM_B, LAB, YARD, ZOOM] = LOCATIONS.map((l) => l[0]);
const [ADMIN, STUDENT, EVAL] = USERS.map((u) => u[0]);

/** The prototype's data, placed in the current month. No `time` means all day. */
const BOOKINGS: Sample[] = [
  { title: "ปฐมนิเทศนิสิตชั้นปีที่ 1", unit: "STUDENT", by: STUDENT, room: HALL, day: 3, time: ["08:30", "12:00"], status: "APPROVED", description: "กิจกรรมต้อนรับนิสิตใหม่ แนะนำระบบการเรียนและสวัสดิการนิสิต" },
  { title: "ประชุมคณะกรรมการออกข้อสอบ", unit: "EVAL", by: EVAL, room: ROOM_B, day: 8, time: ["13:30", "16:00"], status: "APPROVED", description: "ทบทวนพิมพ์เขียวข้อสอบปลายภาคและตรวจสอบความตรงเชิงเนื้อหา" },
  { title: "สอบปฏิบัติ OSCE ชั้นปีที่ 3", unit: "EVAL", by: EVAL, room: LAB, day: 14, days: 2, status: "PENDING", description: "การสอบวัดทักษะทางคลินิกจำนวน 10 สถานี งดใช้เสียงบริเวณชั้น 2" },
  { title: "เปิดระบบลงทะเบียนเรียน", unit: "REG", by: ADMIN, room: ZOOM, day: 16, status: "APPROVED", description: "เปิดให้นิสิตลงทะเบียนเรียนล่วงหน้า พร้อมทีมซัพพอร์ตออนไลน์ตลอดวัน" },
  { title: "ค่ายอาสาพัฒนาชุมชน", unit: "STUDENT", by: STUDENT, room: YARD, day: 16, time: ["13:00", "16:30"], status: "PENDING", description: "กิจกรรมจิตอาสาและแนะแนวสุขภาพเบื้องต้นให้กับชุมชนรอบมหาวิทยาลัย" },
  { title: "ตรวจประเมินคุณภาพภายใน (AUN-QA)", unit: "QA", by: ADMIN, room: HALL, day: 21, time: ["09:00", "15:30"], status: "APPROVED", description: "ซักซ้อมการนำเสนอรายงานการประเมินตนเอง (SAR) ประจำปีการศึกษา" },
  { title: "อบรมอาจารย์ที่ปรึกษาด้านการดูแลนิสิต", unit: "STUDENT", by: STUDENT, room: ROOM_B, day: 24, time: ["13:00", "16:00"], status: "REVISION", description: "Workshop การให้คำปรึกษาและการส่งต่อข้อมูลช่วยเหลือนิสิต", note: "กรุณาแนบกำหนดการฉบับล่าสุดและยืนยันรายชื่อวิทยากร" },
  { title: "ประชุมสรุปผลคะแนนกลางภาค", unit: "EVAL", by: EVAL, room: ROOM_B, day: 24, time: ["09:30", "12:00"], status: "PENDING", description: "วิเคราะห์ค่าความยากง่ายและอำนาจจำแนกของข้อสอบกลางภาค" },
  { title: "ซักซ้อมกิจกรรมรับน้องใหม่", unit: "STUDENT", by: STUDENT, room: ROOM_B, day: 24, time: ["10:30", "12:30"], status: "PENDING", description: "ประชุมเตรียมสถานที่และคิวงานฝ่ายกิจกรรมสโมสรนิสิต" },
  { title: "กิจกรรมส่งท้ายปีสโมสรนิสิต", unit: "STUDENT", by: STUDENT, room: YARD, day: 27, time: ["17:00", "20:30"], status: "REJECTED", description: "กิจกรรมสังสรรค์และมอบรางวัลนิสิตดีเด่นประจำภาคเรียน", note: "ชนกับช่วงปิดอาคารทำความสะอาดประจำปี กรุณาเลื่อนวัน" },
];

async function main() {
  // `update: {}` keeps anything already edited in the app.
  for (const [code, name] of ROLES)
    await db.role.upsert({ where: { code }, create: { code, name }, update: {} });
  for (const [code, name, colorHex] of UNITS)
    await db.activityUnit.upsert({ where: { code }, create: { code, name, colorHex }, update: {} });
  for (const [name, capacity, isOnline] of LOCATIONS)
    await db.location.upsert({ where: { name }, create: { name, capacity, isOnline }, update: {} });

  const passwordHash = await bcrypt.hash(password, 12);
  for (const [email, fullName, role, units] of USERS)
    await db.user.upsert({
      where: { email },
      create: {
        email,
        fullName,
        passwordHash,
        role: { connect: { code: role } },
        units: { create: units.map((code) => ({ unit: { connect: { code } } })) },
      },
      update: {},
    });

  if (await db.activityBooking.count()) {
    console.log("มีข้อมูลการจองอยู่แล้ว จึงไม่เพิ่มกิจกรรมตัวอย่าง");
    return;
  }
  const first = monthStart(todayKey());
  const admin = await db.user.findUniqueOrThrow({ where: { email: ADMIN } });
  for (const b of BOOKINGS) {
    const startDate = addDays(first, b.day - 1);
    const approved = b.status === "APPROVED";
    await db.activityBooking.create({
      data: {
        title: b.title,
        description: b.description,
        status: b.status,
        adminNote: b.note,
        isAllDay: !b.time,
        ...toRange({
          startDate,
          endDate: addDays(startDate, (b.days ?? 1) - 1),
          startTime: b.time?.[0] ?? "00:00",
          endTime: b.time?.[1] ?? "00:00",
          isAllDay: !b.time,
        }),
        unit: { connect: { code: b.unit } },
        location: { connect: { name: b.room } },
        creator: { connect: { email: b.by } },
        ...(approved ? { approver: { connect: { id: admin.id } }, approvedAt: new Date() } : {}),
      },
    });
  }
  console.log(`เพิ่มกิจกรรมตัวอย่าง ${BOOKINGS.length} รายการ`);
}

main().finally(() => db.$disconnect());
