"use client";

import { WarningOutlined } from "@ant-design/icons";
import { Alert, Button, Empty, Input, Modal, Popconfirm, Skeleton } from "antd";
import { useState } from "react";
import useSWR from "swr";
import { formatDateSpan, formatTimeSpan } from "@/lib/time";
import type { BookingDetail, BookingDto } from "@/lib/types";
import { ApproveButton } from "./approve-button";
import { StatusBadge, UnitBadge } from "./badges";
import { useReview } from "./use-review";

interface Props {
  id: number;
  onClose: () => void;
  onOpenDetail: (id: number) => void;
}

export function ConflictModal({ id, onClose, onOpenDetail }: Props) {
  const { data, error } = useSWR<BookingDetail, Error>(`/api/bookings/${id}`);
  return (
    <Modal
      open
      onCancel={onClose}
      width={560}
      footer={<Button onClick={onClose}>ปิดหน้าต่าง</Button>}
      title={
        <span className="flex items-center gap-2">
          <WarningOutlined className="text-amber-600" /> พบกิจกรรมที่สถานที่และเวลาชนกัน
        </span>
      }
    >
      {error ? (
        <Alert type="error" showIcon title={error.message} />
      ) : !data ? (
        <Skeleton active />
      ) : (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-500">รายการที่เลือก</h3>
          <CompareCard booking={data} selected onOpenDetail={onOpenDetail} />
          <h3 className="pt-2 text-xs font-semibold text-rose-600">
            รายการที่เวลาชนกัน ({data.conflicts.length} รายการ
            {data.hasHardConflict && " — มีรายการที่อนุมัติแล้ว"})
          </h3>
          {data.conflicts.map((c) => (
            <CompareCard key={c.id} booking={c} onOpenDetail={onOpenDetail} />
          ))}
          {!data.conflicts.length && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="ไม่พบรายการที่ชนกันแล้ว" />
          )}
        </div>
      )}
    </Modal>
  );
}

const DEFAULT_NOTE = "เวลา/สถานที่ชนกับกิจกรรมอื่น กรุณาปรับเวลาหรือย้ายห้อง";

function CompareCard({
  booking: b,
  selected,
  onOpenDetail,
}: {
  booking: BookingDto;
  selected?: boolean;
  onOpenDetail: (id: number) => void;
}) {
  const { approve, sendBack, pending } = useReview();
  const [note, setNote] = useState(DEFAULT_NOTE);
  return (
    <div
      className={`rounded-xl border p-3 ${
        selected ? "border-indigo-200 bg-indigo-50/40" : "border-amber-200 bg-amber-50/30"
      }`}
    >
      <div className="mb-1 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <UnitBadge unit={b.unit} />
          <StatusBadge status={b.status} />
        </div>
        <span className="text-xs font-bold whitespace-nowrap">{formatTimeSpan(b)}</span>
      </div>
      <div className="font-semibold text-slate-900 wrap-anywhere">{b.title}</div>
      <div className="text-xs text-slate-500">
        {formatDateSpan(b)} • {b.location.name} • {b.creatorName}
      </div>
      <div className="mt-2.5 flex flex-wrap justify-end gap-1.5">
        <Button size="small" onClick={() => onOpenDetail(b.id)}>
          เปิดรายละเอียด
        </Button>
        {b.canReview && (
          <>
            <Popconfirm
              title="ส่งกลับให้แก้ไข"
              description={
                <Input.TextArea
                  aria-label="เหตุผล"
                  rows={3}
                  maxLength={2000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              }
              okText="ส่งกลับ"
              okButtonProps={{ disabled: !note.trim() }}
              onConfirm={() => sendBack(b.id, note, "revision")}
            >
              <Button size="small" color="orange" variant="outlined" disabled={pending}>
                ส่งกลับแก้ไข
              </Button>
            </Popconfirm>
            <ApproveButton size="small" booking={b} pending={pending} onApprove={() => approve(b.id)}>
              อนุมัติรายการนี้
            </ApproveButton>
          </>
        )}
      </div>
    </div>
  );
}
