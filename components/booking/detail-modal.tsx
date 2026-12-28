"use client";

import {
  CalendarOutlined, EditOutlined, EnvironmentOutlined, FilePdfOutlined, UserOutlined,
} from "@ant-design/icons";
import { Alert, Button, Input, Modal, Popconfirm, Skeleton } from "antd";
import { useState } from "react";
import useSWR from "swr";
import { cancelBooking } from "@/app/actions/bookings";
import { useAction } from "@/components/use-action";
import { formatDateSpan, formatTimeSpan } from "@/lib/time";
import type { BookingDetail } from "@/lib/types";
import { ApproveButton } from "./approve-button";
import { AdminNote, ConflictBadge, StatusBadge, UnitBadge } from "./badges";
import { useReview } from "./use-review";

interface Props {
  id: number;
  onClose: () => void;
  onEdit: (booking: BookingDetail) => void;
  onOpenConflicts: (id: number) => void;
}

export function DetailModal({ id, onClose, onEdit, onOpenConflicts }: Props) {
  const { data: b, error } = useSWR<BookingDetail, Error>(`/api/bookings/${id}`);
  return (
    <Modal
      open
      onCancel={onClose}
      footer={null}
      width={480}
      title={
        b && (
          <div className="pr-6">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <UnitBadge unit={b.unit} />
              <StatusBadge status={b.status} />
            </div>
            <div className="text-lg leading-snug font-bold wrap-anywhere">{b.title}</div>
          </div>
        )
      }
    >
      {error ? (
        <Alert type="error" showIcon title={error.message} />
      ) : !b ? (
        <Skeleton active />
      ) : (
        <div className="space-y-2.5 text-sm text-slate-600">
          <div className="flex gap-2.5">
            <CalendarOutlined /> {formatDateSpan(b)} • {formatTimeSpan(b)}
            {!b.isAllDay && " น."}
          </div>
          <div className="flex gap-2.5">
            <EnvironmentOutlined /> {b.location.name}
          </div>
          <div className="flex gap-2.5">
            <UserOutlined /> ผู้ขอจอง: {b.creatorName}
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed whitespace-pre-wrap">
            {b.description || "ไม่มีรายละเอียดเพิ่มเติม"}
          </div>
          {b.attachments.map((a) => (
            <a
              key={a.id}
              href={`/api/attachments/${a.id}`}
              className="flex items-center gap-2 text-xs text-indigo-600 hover:underline"
            >
              <FilePdfOutlined /> <span className="truncate">{a.fileName}</span>
            </a>
          ))}
          <AdminNote note={b.adminNote} />
          <ConflictBadge booking={b} onOpen={onOpenConflicts} />
          {b.canReview && <ReviewPanel booking={b} onDone={onClose} />}
          {b.canEdit && <EditPanel booking={b} onDone={onClose} onEdit={() => onEdit(b)} />}
        </div>
      )}
    </Modal>
  );
}

function ReviewPanel({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const { approve, sendBack, pending } = useReview();
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);

  async function send(kind: "revision" | "reject") {
    if (!note.trim()) return setMissing(true);
    if (await sendBack(booking.id, note, kind)) onDone();
  }

  return (
    <div className="space-y-3 border-t border-slate-100 pt-4">
      <label className="block text-xs font-medium text-slate-700">
        หมายเหตุถึงนักวิชาการ (จำเป็นเมื่อส่งกลับ/ไม่อนุมัติ)
        <Input.TextArea
          className="mt-1"
          rows={2}
          maxLength={2000}
          value={note}
          status={missing ? "error" : undefined}
          placeholder="ระบุเหตุผลหรือข้อเสนอแนะ..."
          onChange={(e) => {
            setNote(e.target.value);
            setMissing(false);
          }}
        />
      </label>
      {missing && (
        <p role="alert" className="text-xs text-rose-600">
          กรุณาระบุเหตุผลก่อนส่งกลับหรือไม่อนุมัติ
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button danger disabled={pending} onClick={() => send("reject")}>
          ไม่อนุมัติ
        </Button>
        <Button color="orange" variant="outlined" disabled={pending} onClick={() => send("revision")}>
          ส่งกลับแก้ไข
        </Button>
        <ApproveButton
          booking={booking}
          pending={pending}
          onApprove={async () => (await approve(booking.id)) && onDone()}
        >
          อนุมัติการจอง
        </ApproveButton>
      </div>
    </div>
  );
}

function EditPanel({
  booking,
  onDone,
  onEdit,
}: {
  booking: BookingDetail;
  onDone: () => void;
  onEdit: () => void;
}) {
  const { run, pending, message } = useAction();

  async function cancel() {
    if (!(await run(() => cancelBooking(booking.id))).ok) return;
    message.success("ยกเลิกกิจกรรมแล้ว");
    onDone();
  }

  return (
    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
      <Popconfirm
        title="ยกเลิกกิจกรรมนี้?"
        description="เมื่อยกเลิกแล้วจะแก้ไขหรือเปิดใช้อีกไม่ได้"
        okText="ยกเลิกกิจกรรม"
        cancelText="ไม่ใช่"
        okButtonProps={{ danger: true }}
        onConfirm={cancel}
      >
        <Button type="text" danger loading={pending}>
          ยกเลิกกิจกรรม
        </Button>
      </Popconfirm>
      <Button type={booking.canReview ? "default" : "primary"} icon={<EditOutlined />} onClick={onEdit}>
        แก้ไข
      </Button>
    </div>
  );
}
