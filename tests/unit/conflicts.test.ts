import { expect, it } from "vitest";
import { conflictFinder, OCCUPYING, overlaps, type Slot } from "@/lib/conflicts";
import { BOOKING_STATUSES } from "@/lib/types";

/** Repeatable pseudo-random numbers, so a failure can be reproduced. */
function random(seed: number) {
  return (max: number) => (seed = (seed * 48271) % 2147483647) % max;
}

function randomSlots(seed: number, count: number): Slot[] {
  const next = random(seed);
  return Array.from({ length: count }, (_, i) => {
    const start = next(500);
    // Mostly short, sometimes long enough to span many others.
    const length = 1 + next(next(10) === 0 ? 300 : 8);
    return {
      id: i + 1,
      locationId: 1 + next(3),
      startAt: new Date(start * 36e5),
      endAt: new Date((start + length) * 36e5),
      status: BOOKING_STATUSES[next(BOOKING_STATUSES.length)],
      isOnline: false,
    };
  });
}

it("finds exactly what comparing every pair finds", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const all = randomSlots(seed, 200);
    const find = conflictFinder(all);
    for (const a of all) {
      const want = OCCUPYING.includes(a.status)
        ? all.filter(
            (b) => b.id !== a.id && b.locationId === a.locationId && OCCUPYING.includes(b.status) && overlaps(a, b),
          )
        : [];
      expect(find(a).map((s) => s.id).sort()).toEqual(want.map((s) => s.id).sort());
    }
  }
});
