"use client";

import {
  FullscreenOutlined, LeftOutlined, RightOutlined, WarningOutlined,
} from "@ant-design/icons";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { holidayMap } from "@/components/calendar/day-style";
import { Logo } from "@/components/logo";
import {
  addDays, dateKey, formatThaiDate, formatThaiMonth, monthStart, thaiDayName, timeKey,
} from "@/lib/time";
import { AgendaPanel } from "./agenda-panel";
import { BookingDialog } from "./booking-dialog";
import { useDisplayBookings, useDisplayUnits } from "./use-display-data";
import { useIdle, useRecentInput, useWakeLock } from "./use-kiosk";

const DisplayCalendar = dynamic(() => import("./display-calendar"), { ssr: false });

const UPCOMING_DAYS = 60;

const IDLE_MS = 60_000;

/** What a viewer chose to look at. Null fields follow the clock. */
interface Picked {
  month: string | null;
  date: string | null;
  page: number | null;
  bookingId: number | null;
}

const NOTHING: Picked = { month: null, date: null, page: null, bookingId: null };

const BUTTON =
  "cursor-pointer rounded-[0.5em] border border-slate-300 bg-white px-[0.8em] py-[0.3em] hover:bg-slate-100";

/**
 * Public screen that runs unattended. Viewers may browse it, and it returns to today by itself.
 * Every size is in em, and 1em follows the screen size.
 */
export function DisplayBoard({ initialNow }: { initialNow: number }) {
  const [clock, setClock] = useState(initialNow);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  // The offset only changes when data arrives, so the first request uses the page's time.
  const [offset, setOffset] = useState(0);
  const now = clock + offset;
  const today = dateKey(new Date(now));
  const thisMonth = monthStart(today);

  const [picked, setPicked] = useState(NOTHING);
  const pick = useCallback((p: Partial<Picked>) => setPicked((old) => ({ ...old, ...p })), []);
  const reset = useCallback(() => setPicked(NOTHING), []);
  const selectDate = useCallback((date: string) => pick({ date, page: 0 }), [pick]);
  const open = useCallback((bookingId: number) => pick({ bookingId }), [pick]);
  const browsing = picked !== NOTHING;
  useIdle(browsing, reset, IDLE_MS);

  const month = picked.month ?? thisMonth;
  const date = picked.date ?? today;

  const { data, error } = useDisplayBookings(thisMonth, addDays(today, UPCOMING_DAYS));
  // Another month must not show the previous one's bookings while it loads.
  const away = useDisplayBookings(month === thisMonth ? null : month, undefined, {
    keepPreviousData: false,
  });
  const shown = month === thisMonth ? data : away.data;
  // A day picked in the grid belongs to the month on screen; today is always in the main data.
  const agenda = date === today ? data : shown;
  const agendaError = date === today ? error : (away.error ?? error);
  const opened = [...(shown?.bookings ?? NONE), ...(data?.bookings ?? NONE)].find(
    (b) => b.id === picked.bookingId,
  );
  const turnMonth = (step: number) => setPicked({ ...NOTHING, month: monthStart(month, step) });
  if (data && data.clockOffset !== offset) setOffset(data.clockOffset);

  const master = useDisplayUnits();
  const holidays = useMemo(() => holidayMap(master.data?.holidays), [master.data?.holidays]);
  const units = new Map(master.data?.units.map((u) => [u.id, u]));
  // A unit that was switched off can still have bookings on the calendar.
  const legend = [
    ...units.values(),
    ...new Map(
      data?.bookings.filter((b) => !units.has(b.unit.id)).map((b) => [b.unit.id, b.unit]),
    ).values(),
  ];

  useWakeLock();
  const active = useRecentInput();

  return (
    <div
      className={`tv-screen fixed inset-0 flex flex-col gap-[0.8em] overflow-hidden bg-slate-50 p-[1em] text-slate-800 ${
        active ? "" : "cursor-none **:cursor-none!"
      }`}
    >
      <header className="flex items-center justify-between gap-[1em]">
        <div className="flex items-center gap-[0.8em]">
          <Logo className="h-[4em] w-[4em]" />
          <h1 className="text-[1.9em] font-bold text-slate-900">ปฏิทินกิจกรรมงานวิชาการ</h1>
        </div>
        <div className="flex items-center gap-[1.2em]">
          {active && (
            <button
              type="button"
              className={BUTTON}
              onClick={() =>
                void (document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
                ).catch(() => {})
              }
            >
              <FullscreenOutlined /> เต็มจอ
            </button>
          )}
          <span className="text-[1.4em] font-semibold text-slate-700">
            {thaiDayName(today)}ที่ {formatThaiDate(today)}
          </span>
          <time className="text-[2.6em] leading-none font-bold text-indigo-700 tabular-nums">
            {timeKey(new Date(now))}
          </time>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] gap-[0.8em]">
        <section className="flex min-h-0 flex-col gap-[0.5em] rounded-[0.8em] border border-slate-200 bg-white p-[1em] shadow-sm">
          <div className="flex items-center gap-[0.8em]">
            <h2 className="text-[1.5em] leading-tight font-bold text-slate-900">
              {formatThaiMonth(month)}
            </h2>
            {!shown && data && (
              <span className="text-slate-600" role="status">
                {away.error ? "โหลดข้อมูลไม่สำเร็จ กำลังลองใหม่..." : "กำลังโหลดข้อมูล..."}
              </span>
            )}
            {/* Hidden, not removed, so that the calendar below keeps its size. */}
            <div className={`ml-auto flex gap-[0.5em] ${active || browsing ? "" : "invisible"}`}>
              <button
                type="button"
                className={`${BUTTON} ${browsing ? "" : "invisible"}`}
                onClick={reset}
              >
                กลับไปวันนี้
              </button>
              <button type="button" className={BUTTON} aria-label="เดือนก่อน" onClick={() => turnMonth(-1)}>
                <LeftOutlined />
              </button>
              <button type="button" className={BUTTON} aria-label="เดือนถัดไป" onClick={() => turnMonth(1)}>
                <RightOutlined />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <DisplayCalendar
              bookings={shown?.bookings ?? NONE}
              holidays={holidays}
              month={month}
              today={today}
              selected={date}
              onSelectDate={selectDate}
              onOpen={open}
            />
          </div>
        </section>
        {agenda ? (
          <AgendaPanel
            bookings={agenda.bookings}
            now={now}
            date={date}
            holiday={holidays.get(date)}
            page={picked.page}
            onPage={(page) => pick({ date, page })}
            onOpen={open}
          />
        ) : (
          <aside className="flex items-center justify-center rounded-[0.8em] border border-slate-200 bg-white text-[1.2em] text-slate-600">
            {agendaError ? "โหลดข้อมูลไม่สำเร็จ กำลังลองใหม่..." : "กำลังโหลดข้อมูล..."}
          </aside>
        )}
      </div>

      <footer className="flex items-center justify-between gap-[1.5em]">
        <ul className="flex flex-wrap gap-x-[1.6em] gap-y-[0.2em] text-[1.15em] font-medium">
          {legend.map((u) => (
            <li key={u.id} className="flex items-center gap-[0.5em]">
              <span
                className="h-[1.1em] w-[1.1em] rounded-[0.25em]"
                style={{ backgroundColor: u.colorHex }}
              />
              {u.name}
            </li>
          ))}
        </ul>
        {data && (
          <span
            className={`shrink-0 ${error ? "font-semibold text-rose-700" : "text-slate-500"}`}
            role="status"
          >
            {error && (
              <>
                <WarningOutlined /> ขาดการเชื่อมต่อ ·{" "}
              </>
            )}
            อัปเดตล่าสุด {timeKey(new Date(data.updatedAt))} น.
          </span>
        )}
      </footer>

      {opened && <BookingDialog booking={opened} onClose={() => pick({ bookingId: null })} />}
    </div>
  );
}

const NONE: never[] = [];
