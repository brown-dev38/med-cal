"use client";

import { EnvironmentOutlined, LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons";
import { Button, Empty, Skeleton } from "antd";
import { AdminNote, ConflictBadge, OnlineBadge, StatusBadge, UnitBadge } from "@/components/booking/badges";
import { addDays, formatThaiDate, formatTimeSpan, occursOn, thaiDayName } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

interface Props {
  className: string;
  bookings: BookingDto[];
  loading: boolean;
  date: string;
  /** Name of the public holiday on `date`. */
  holiday?: string;
  today: string;
  canBook: boolean;
  onDateChange: (date: string) => void;
  onOpen: (id: number) => void;
  onOpenConflicts: (id: number) => void;
  onAdd: (date: string) => void;
}

function cardStyle(b: BookingDto) {
  if (b.hasHardConflict) return "border-rose-300 bg-rose-50/25";
  if (b.conflictCount) return "border-amber-300 bg-amber-50/25";
  if (b.status === "PENDING") return "border-dashed border-slate-300 bg-amber-50/15";
  return "border-slate-200 bg-white";
}

export function DailyPanel(p: Props) {
  const items = p.bookings
    .filter((b) => occursOn(b, p.date))
    .sort((a, b) => Number(b.isAllDay) - Number(a.isAllDay) || a.startAt.localeCompare(b.startAt));

  return (
    <aside
      className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${p.className}`}
      aria-label="รายละเอียดประจำวัน"
    >
      <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-indigo-700">
          รายละเอียดประจำวัน
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5">
            {items.length} กิจกรรม
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-900">{formatThaiDate(p.date)}</h2>
            <p className="text-[11px] text-slate-500">
              {thaiDayName(p.date)}
              {p.date === p.today && " • วันนี้"}
            </p>
            {p.holiday && <p className="text-xs font-semibold text-red-600">{p.holiday}</p>}
          </div>
          <div className="flex gap-1">
            <Button
              size="small"
              icon={<LeftOutlined />}
              aria-label="วันก่อนหน้า"
              onClick={() => p.onDateChange(addDays(p.date, -1))}
            />
            <Button
              size="small"
              icon={<RightOutlined />}
              aria-label="วันถัดไป"
              onClick={() => p.onDateChange(addDays(p.date, 1))}
            />
          </div>
        </div>
      </div>

      <div className="max-h-[460px] space-y-2.5 overflow-y-auto p-3.5">
        {p.loading ? (
          <Skeleton active />
        ) : (
          !items.length && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="ไม่มีกิจกรรมในวันนี้ตามตัวกรอง" />
          )
        )}
        {items.map((b) => (
          <article key={b.id} className={`rounded-xl border p-3 hover:shadow-sm ${cardStyle(b)}`}>
            <button
              type="button"
              className="block w-full cursor-pointer text-left"
              onClick={() => p.onOpen(b.id)}
            >
              <span className="mb-1.5 flex items-start justify-between gap-2">
                <span className="flex flex-wrap items-center gap-1.5">
                  <UnitBadge unit={b.unit} />
                  <StatusBadge status={b.status} />
                  <OnlineBadge location={b.onlineLocation} />
                </span>
                <span className="text-[11px] font-semibold whitespace-nowrap text-slate-600">
                  {formatTimeSpan(b)}
                </span>
              </span>
              <span className="block text-sm font-semibold text-slate-900 wrap-anywhere">{b.title}</span>
              <span className="mt-1 block truncate text-[11px] text-slate-500">
                <EnvironmentOutlined /> {b.location.name}
              </span>
              {b.description && (
                <span className="mt-1 line-clamp-2 text-[11px] text-slate-500">{b.description}</span>
              )}
            </button>
            <ConflictBadge booking={b} onOpen={p.onOpenConflicts} />
            <AdminNote note={b.adminNote} />
          </article>
        ))}
      </div>

      {p.canBook && (
        <div className="border-t border-slate-100 bg-slate-50/50 p-3.5">
          <Button type="primary" block icon={<PlusOutlined />} onClick={() => p.onAdd(p.date)}>
            จองกิจกรรมในวันนี้
          </Button>
        </div>
      )}
    </aside>
  );
}
