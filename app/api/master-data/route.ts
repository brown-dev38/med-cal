import { connection } from "next/server";
import { getMasterData } from "@/lib/master-data";
import { runRoute } from "@/lib/respond";

export async function GET() {
  return runRoute(async () => {
    await connection();
    return getMasterData();
  });
}
