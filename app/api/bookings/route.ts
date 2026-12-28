import type { NextRequest } from "next/server";
import { getActor } from "@/lib/auth";
import { getBookings } from "@/lib/bookings";
import { runRoute } from "@/lib/respond";
import { bookingQuerySchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  return runRoute(async () => {
    const query = bookingQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return getBookings(await getActor(), query);
  });
}
