"use client";

import {
  CalendarOutlined, CloseOutlined, EnvironmentOutlined, UserOutlined, VideoCameraOutlined,
} from "@ant-design/icons";
import { useEffect, useRef } from "react";
import { formatDateSpan, formatTimeSpan } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

/** A native dialog stays inside the board, so its text follows the screen size as well. */
export function BookingDialog({ booking: b, onClose }: { booking: BookingDto; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="booking-title"
      className="m-auto w-[44em] max-w-[92vw] rounded-[0.8em] border-t-[0.6em] bg-white text-slate-700 shadow-2xl backdrop:bg-slate-900/50"
      style={{ borderTopColor: b.unit.colorHex }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Only the backdrop reports the dialog itself as the target.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[80vh] flex-col gap-[0.8em] p-[1.4em] text-[1.2em]">
        <div className="flex items-start justify-between gap-[1em]">
          <span
            className="rounded-full px-[0.8em] py-[0.1em] font-semibold text-white"
            style={{ backgroundColor: b.unit.colorHex }}
          >
            {b.unit.name}
          </span>
          <button
            type="button"
            aria-label="ปิด"
            className="flex h-[2em] w-[2em] shrink-0 cursor-pointer items-center justify-center rounded-[0.5em] border border-slate-300 hover:bg-slate-100"
            onClick={onClose}
          >
            <CloseOutlined />
          </button>
        </div>
        <h2 id="booking-title" className="text-[1.4em] leading-snug font-bold wrap-anywhere text-slate-900">
          {b.title}
        </h2>
        <p>
          <CalendarOutlined /> {formatDateSpan(b)} · {formatTimeSpan(b)}
          {!b.isAllDay && " น."}
        </p>
        <p>
          <EnvironmentOutlined /> {b.location.name}
        </p>
        {b.onlineLocation && (
          <p>
            <VideoCameraOutlined /> {b.onlineLocation.name}
          </p>
        )}
        <p>
          <UserOutlined /> ผู้รับผิดชอบ: {b.creatorName}
        </p>
        <div className="min-h-[3em] overflow-y-auto rounded-[0.6em] bg-slate-50 p-[0.8em] wrap-anywhere whitespace-pre-wrap">
          {b.description || "ไม่มีรายละเอียดเพิ่มเติม"}
        </div>
      </div>
    </dialog>
  );
}
