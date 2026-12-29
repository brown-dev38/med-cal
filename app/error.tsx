"use client";

import { useEffect } from "react";

/** Also shown when a new version was deployed while the page was open, which only a reload fixes. */
export default function ErrorPage({ error }: { error: unknown }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto my-16 max-w-md px-4 text-center">
      <h1 className="text-xl font-bold text-slate-900">เกิดข้อผิดพลาด</h1>
      <p className="mt-2 text-sm text-slate-600">
        หน้านี้ทำงานต่อไม่ได้ กรุณาโหลดใหม่ หากยังพบปัญหา กรุณาแจ้งผู้ดูแลระบบ
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-5 cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        โหลดหน้าใหม่
      </button>
    </div>
  );
}
