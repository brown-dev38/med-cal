import type { NextRequest } from "next/server";
import { GUEST } from "@/lib/auth";
import { getBookings } from "@/lib/bookings";
import { runRoute } from "@/lib/respond";
import { bookingQuerySchema } from "@/lib/schemas";

/** Public screens: always the visitor's view, even if the browser is signed in as staff. */
export async function GET(request: NextRequest) {
  return runRoute(async () => {
    const query = bookingQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    const bookings = await getBookings(GUEST, query);
    // The server's clock, because the one in a TV is often wrong.
    return { now: Date.now(), bookings };
  });
}
