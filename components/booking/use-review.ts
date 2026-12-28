"use client";

import { approveBooking, rejectBooking, requestRevision } from "@/app/actions/bookings";
import { useAction } from "@/components/use-action";

export function useReview() {
  const { run, pending, message } = useAction();

  async function approve(id: number) {
    const result = await run(() => approveBooking(id));
    if (!result.ok) return false;
    const left = result.data.remainingConflicts;
    if (left)
      message.warning(`อนุมัติแล้ว — ยังมีอีก ${left} คำขอที่เวลาชนกัน กรุณาตรวจสอบในคิว`, 6);
    else message.success("อนุมัติการจองเรียบร้อยแล้ว");
    return true;
  }

  async function sendBack(id: number, note: string, kind: "revision" | "reject") {
    const action = kind === "revision" ? requestRevision : rejectBooking;
    const result = await run(() => action(id, note));
    if (result.ok)
      message.success(kind === "revision" ? "ส่งกลับให้แก้ไขแล้ว" : "ไม่อนุมัติคำขอแล้ว");
    return result.ok;
  }

  return { approve, sendBack, pending };
}
