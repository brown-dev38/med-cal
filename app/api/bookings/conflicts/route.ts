import type { NextRequest } from "next/server";
import { getActor } from "@/lib/auth";
import { checkBookingConflicts } from "@/lib/bookings";
import { runRoute } from "@/lib/respond";
import { conflictQuerySchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  return runRoute(async () => {
    const query = conflictQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return checkBookingConflicts(await getActor(), query);
  });
}
