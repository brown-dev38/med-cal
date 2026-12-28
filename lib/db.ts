import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("ไม่พบ DATABASE_URL ให้คัดลอก .env.example เป็น .env ก่อน");
  return new PrismaClient({ adapter: new PrismaMariaDb(url) });
}

const store = globalThis as unknown as { medCalDb?: PrismaClient };
export const db = store.medCalDb ?? createClient();
if (process.env.NODE_ENV !== "production") store.medCalDb = db;

export type Tx = Prisma.TransactionClient;
