"use client";

import { CalendarOutlined, EnvironmentOutlined } from "@ant-design/icons";
import { Alert, Button, Empty, Skeleton } from "antd";
import { ApproveButton } from "@/components/booking/approve-button";
import { AdminNote, ConflictBadge, OnlineBadge, StatusBadge, UnitBadge } from "@/components/booking/badges";
import { useReview } from "@/components/booking/use-review";
import { formatDateSpan, formatTimeSpan } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

interface Props {
  isAdmin: boolean;
  items?: BookingDto[];
  error?: Error;
  onOpen: (id: number) => void;
  onOpenConflicts: (id: number) => void;
}

export function QueueView({ isAdmin, items, error, onOpen, onOpenConflicts }: Props) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-3.5">
        <h2 className="font-bold text-slate-900">
          {isAdmin ? "คิวรออนุมัติการจองกิจกรรม" : "คำขอของฉัน"}
        </h2>
        <p className="text-xs text-slate-500">
          {isAdmin
            ? "ตรวจสอบความซ้ำซ้อนของห้องและอนุมัติหรือส่งกลับแก้ไขได้ทันที"
            : "ติดตามสถานะคำขอ หรือเปิดแก้ไขรายการที่ถูกส่งกลับ"}
        </p>
      </div>
      {error ? (
        <Alert className="m-4" type="error" showIcon title={error.message} />
      ) : !items ? (
        <Skeleton active className="p-5" />
      ) : !items.length ? (
        <Empty className="py-10" description="ไม่มีรายการค้างอยู่ในขณะนี้" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((b) => (
            <QueueItem
              key={b.id}
              booking={b}
              isAdmin={isAdmin}
              onOpen={onOpen}
              onOpenConflicts={onOpenConflicts}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function QueueItem({
  booking: b,
  isAdmin,
  onOpen,
  onOpenConflicts,
}: Omit<Props, "items" | "error"> & { booking: BookingDto }) {
  const { approve, pending } = useReview();
  return (
    <li className="flex flex-col justify-between gap-3 p-4 hover:bg-slate-50 sm:flex-row sm:items-center">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <UnitBadge unit={b.unit} />
          <StatusBadge status={b.status} />
          <OnlineBadge location={b.onlineLocation} />
          <span className="text-[11px] text-slate-500">• {b.creatorName}</span>
        </div>
        <div className="text-sm font-semibold text-slate-900 wrap-anywhere">{b.title}</div>
        <div className="flex flex-wrap gap-x-3 text-xs text-slate-500">
          <span>
            <CalendarOutlined /> {formatDateSpan(b)} ({formatTimeSpan(b)})
          </span>
          <span>
            <EnvironmentOutlined /> {b.location.name}
          </span>
        </div>
        <ConflictBadge booking={b} onOpen={onOpenConflicts} />
        <AdminNote note={b.adminNote} />
      </div>
      <div className="flex shrink-0 gap-2">
        {b.canReview && (
          <ApproveButton booking={b} pending={pending} onApprove={() => approve(b.id)} />
        )}
        <Button onClick={() => onOpen(b.id)}>{isAdmin ? "ตรวจสอบ" : "เปิดดู / แก้ไข"}</Button>
      </div>
    </li>
  );
}
