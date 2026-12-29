"use client";

import { EnvironmentOutlined, LeftOutlined, RightOutlined, UserOutlined } from "@ant-design/icons";
import { agendaPages, type AgendaItem } from "@/lib/agenda";
import { dateKey, formatDateSpan, formatThaiDate, formatTimeSpan, thaiDayName } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

const PAGE_MS = 12_000;

const PAGER =
  "flex h-[1.7em] w-[1.7em] cursor-pointer items-center justify-center rounded-[0.4em] border border-slate-300 hover:bg-slate-100";

interface Props {
  bookings: BookingDto[];
  now: number;
  date: string;
  /** Name of the public holiday on `date`. */
  holiday?: string;
  /** Page chosen by hand. Without it, a busy day turns its own pages as `now` ticks. */
  page: number | null;
  onPage: (page: number) => void;
  onOpen: (id: number) => void;
}

export function AgendaPanel({ bookings, now, date, holiday, page, onPage, onOpen }: Props) {
  const pages = agendaPages(bookings, now, date);
  const isToday = date === dateKey(new Date(now));
  // Bookings can be cancelled while somebody is on the last page.
  const index =
    page === null ? Math.floor(now / PAGE_MS) % pages.length : Math.min(page, pages.length - 1);
  const turn = (step: number) => onPage((index + step + pages.length) % pages.length);
  const { today, upcoming } = pages[index];
  const total = pages.reduce((sum, p) => sum + p.today.length, 0);

  return (
    <aside className="flex min-h-0 flex-col gap-[0.45em] rounded-[0.8em] border border-slate-200 bg-white px-[1em] py-[0.7em] shadow-sm">
      <div className="flex items-center justify-between gap-[0.5em] whitespace-nowrap">
        <h2 className="truncate text-[1.35em] font-bold text-indigo-700">
          {isToday ? "กิจกรรมวันนี้" : `${thaiDayName(date)}ที่ ${formatThaiDate(date)}`}
        </h2>
        <div className="flex items-center gap-[0.4em] font-semibold text-slate-600">
          {total} กิจกรรม
          {pages.length > 1 && (
            <>
              <button type="button" aria-label="หน้าก่อน" className={PAGER} onClick={() => turn(-1)}>
                <LeftOutlined />
              </button>
              {index + 1}/{pages.length}
              <button type="button" aria-label="หน้าถัดไป" className={PAGER} onClick={() => turn(1)}>
                <RightOutlined />
              </button>
            </>
          )}
        </div>
      </div>
      {holiday && <p className="truncate text-[1.1em] font-semibold text-red-600">{holiday}</p>}
      {!total && (
        <p className="rounded-[0.6em] bg-slate-50 px-[1em] py-[0.8em] text-[1.1em] text-slate-600">
          {isToday ? "วันนี้ไม่มีกิจกรรม" : "ไม่มีกิจกรรมในวันนี้"}
        </p>
      )}
      {today.map((i) => (
        <Card key={i.booking.id} item={i} onOpen={onOpen} />
      ))}
      {upcoming.length > 0 && (
        <h2 className="mt-[0.2em] text-[1.35em] font-bold text-slate-700">กิจกรรมถัดไป</h2>
      )}
      {upcoming.map((i) => (
        <Card key={i.booking.id} item={i} onOpen={onOpen} showDate />
      ))}
    </aside>
  );
}

function Card({
  item: { booking: b, phase },
  onOpen,
  showDate,
}: {
  item: AgendaItem;
  onOpen: (id: number) => void;
  showDate?: boolean;
}) {
  return (
    <article
      className={`relative flex max-h-[9em] min-h-0 flex-1 flex-col justify-center overflow-hidden rounded-[0.6em] border border-l-[0.5em] px-[0.8em] leading-[1.35] ${
        phase === "now" ? "bg-indigo-50" : "bg-white hover:bg-slate-50"
      } ${phase === "done" ? "opacity-55" : ""}`}
      style={{ borderColor: "#e2e8f0", borderLeftColor: b.unit.colorHex }}
    >
      <div className="flex items-center justify-between gap-[0.5em] font-semibold whitespace-nowrap text-slate-700">
        <span className="truncate">
          {showDate && `${formatDateSpan(b)} · `}
          {formatTimeSpan(b)}
        </span>
        {phase === "now" && (
          <span className="rounded-full bg-emerald-600 px-[0.7em] text-[0.85em] text-white">
            กำลังดำเนินการ
          </span>
        )}
        {phase === "done" && <span className="text-[0.85em]">เสร็จสิ้น</span>}
      </div>
      <h3 className="line-clamp-2 shrink-0 text-[1.15em] leading-[1.35] font-bold text-slate-900">
        {/* The button covers the whole card. */}
        <button
          type="button"
          className="cursor-pointer text-left after:absolute after:inset-0"
          onClick={() => onOpen(b.id)}
        >
          {b.title}
        </button>
      </h3>
      <p className="truncate text-slate-600">
        <EnvironmentOutlined /> {b.location.name}
        {b.onlineLocation && ` · ${b.onlineLocation.name}`} · {b.unit.name}
      </p>
      <p className="truncate text-slate-600">
        <UserOutlined /> ผู้รับผิดชอบ: {b.creatorName}
      </p>
    </article>
  );
}
