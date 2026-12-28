import { getActor } from "@/lib/auth";
import { getQueue } from "@/lib/bookings";
import { runRoute } from "@/lib/respond";

export async function GET() {
  return runRoute(async () => getQueue(await getActor()));
}
