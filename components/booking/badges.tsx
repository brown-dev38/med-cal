"use client";

import { DiffOutlined, VideoCameraOutlined, WarningOutlined } from "@ant-design/icons";
import { STATUS_META } from "@/lib/labels";
import type { BookingDto, BookingStatus } from "@/lib/types";

export const UnitBadge = ({ unit }: { unit: { name: string; colorHex: string } }) => (
  <span
    className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
    style={{ backgroundColor: unit.colorHex }}
  >
    {unit.name}
  </span>
);

export const StatusBadge = ({ status }: { status: BookingStatus }) => (
  <span
    className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${STATUS_META[status].badge}`}
  >
    {STATUS_META[status].label}
  </span>
);

export const OnlineBadge = ({ location }: { location: BookingDto["onlineLocation"] }) =>
  location && (
    <span className="rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700">
      <VideoCameraOutlined /> {location.name}
    </span>
  );

export function ConflictBadge({
  booking: b,
  onOpen,
}: {
  booking: BookingDto;
  onOpen: (id: number) => void;
}) {
  if (!b.conflictCount) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
          b.hasHardConflict
            ? "border-rose-200 bg-rose-50 text-rose-700"
            : "border-amber-200 bg-amber-50 text-amber-700"
        }`}
      >
        <WarningOutlined />
        {b.hasHardConflict ? "ชนรายการอนุมัติแล้ว" : "เวลาชนกัน"} ({b.conflictCount})
      </span>
      <button
        type="button"
        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700 hover:bg-slate-100"
        onClick={() => onOpen(b.id)}
      >
        <DiffOutlined /> ดูรายการที่ชนกัน
      </button>
    </div>
  );
}

export const AdminNote = ({ note }: { note: string | null }) =>
  note ? (
    <div className="mt-2 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs whitespace-pre-wrap text-orange-800">
      หมายเหตุจากผู้ดูแลระบบ: {note}
    </div>
  ) : null;
