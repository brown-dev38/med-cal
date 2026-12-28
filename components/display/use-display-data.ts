"use client";

import useSWR, { type SWRConfiguration } from "swr";
import { addDays, fromLocal, monthStart } from "@/lib/time";
import type { BookingDto, MasterData } from "@/lib/types";

const RETRY_MS = 30_000;

async function load(url: string) {
  // Without a limit, a connection that hangs would stop all later updates.
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** SWR stops polling after an error, so a screen nobody touches must keep retrying. */
const unattended: SWRConfiguration = {
  keepPreviousData: true,
  refreshWhenHidden: true,
  shouldRetryOnError: true,
  onErrorRetry: (_error, _key, _config, revalidate, { retryCount }) => {
    setTimeout(() => void revalidate({ retryCount }), RETRY_MS);
  },
};

interface DisplayData {
  bookings: BookingDto[];
  /** Server time of the last successful update. */
  updatedAt: number;
  /** Server clock minus this device's clock. */
  clockOffset: number;
}

/**
 * Bookings from the week before `month` until past its last grid row, or until `end` if later.
 * Pass null to load nothing.
 */
export function useDisplayBookings(month: string | null, end = "", options?: SWRConfiguration) {
  let url: string | null = null;
  if (month) {
    const gridEnd = addDays(monthStart(month, 1), 14);
    url = `/api/display?${new URLSearchParams({
      start: fromLocal(addDays(month, -7)).toISOString(),
      end: fromLocal(end > gridEnd ? end : gridEnd).toISOString(),
    })}`;
  }
  return useSWR<DisplayData, Error>(
    url,
    async (url: string) => {
      const body: { now: number; bookings: BookingDto[] } = await load(url);
      return {
        bookings: body.bookings,
        updatedAt: body.now,
        clockOffset: body.now - Date.now(),
      };
    },
    { ...unattended, refreshInterval: 60_000, ...options },
  );
}

export const useDisplayUnits = () =>
  useSWR<MasterData, Error>("/api/master-data", load, {
    ...unattended,
    refreshInterval: 5 * 60_000,
  });
