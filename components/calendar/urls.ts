import { fromLocal } from "@/lib/time";

/** `start` and `end` are Bangkok dates; `end` is exclusive. */
export function bookingsUrl(start: string, end: string, search = "") {
  const params = new URLSearchParams({
    start: fromLocal(start).toISOString(),
    end: fromLocal(end).toISOString(),
  });
  if (search) params.set("search", search);
  return `/api/bookings?${params}`;
}
