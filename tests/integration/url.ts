import "dotenv/config";

/** Tests wipe their database, so refuse anything not clearly named as a test one. */
export function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("ไม่พบ TEST_DATABASE_URL ใน .env");
  if (!new URL(url).pathname.endsWith("_test"))
    throw new Error("ชื่อฐานข้อมูลใน TEST_DATABASE_URL ต้องลงท้ายด้วย _test");
  return url;
}
