"use client";

import { CheckCircleOutlined, ClockCircleOutlined, ContainerOutlined, RollbackOutlined } from "@ant-design/icons";
import { Skeleton } from "antd";
import { formatThaiMonth, formatThaiYear } from "@/lib/time";
import type { BookingDto, BookingStatus } from "@/lib/types";
import type { Period } from "./period";

const CARDS: { status: BookingStatus | null; label: string; color: string; icon: React.ReactNode }[] = [
  { status: null, label: "กิจกรรมทั้งหมด", color: "text-slate-900", icon: <ContainerOutlined /> },
  { status: "APPROVED", label: "อนุมัติแล้ว", color: "text-emerald-600", icon: <CheckCircleOutlined /> },
  { status: "PENDING", label: "รออนุมัติ", color: "text-amber-600", icon: <ClockCircleOutlined /> },
  { status: "REVISION", label: "ส่งกลับแก้ไข", color: "text-orange-600", icon: <RollbackOutlined /> },
];

interface Props {
  bookings?: BookingDto[];
  period: Period;
  onSelect: (status: BookingStatus | null) => void;
}

/** For staff. Totals for the whole month or year; the filters below do not change them. */
export function KpiCards({ bookings, period, onSelect }: Props) {
  const counted = bookings?.filter((b) => b.status !== "CANCELLED" && b.status !== "DRAFT");
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map((c) => (
        <button
          key={c.label}
          type="button"
          onClick={() => onSelect(c.status)}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm hover:border-indigo-300"
        >
          <span className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>
              {c.label}
              <span className="block text-[11px] font-normal">
                {period.isYear ? formatThaiYear(period.start) : formatThaiMonth(period.start)}
              </span>
            </span>
            <span className={`text-lg ${c.color}`}>{c.icon}</span>
          </span>
          {counted ? (
            <span className={`mt-1 block text-2xl font-bold ${c.color}`}>
              {c.status ? counted.filter((b) => b.status === c.status).length : counted.length}
            </span>
          ) : (
            <Skeleton.Button active size="small" className="mt-2" />
          )}
        </button>
      ))}
    </div>
  );
}
