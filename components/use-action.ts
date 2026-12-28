"use client";

import { App } from "antd";
import { useState } from "react";
import { refreshData } from "@/lib/client";
import type { ActionResult } from "@/lib/types";

/** Runs a Server Action with a pending flag, an error toast and a data refresh. */
export function useAction() {
  const { message } = App.useApp();
  const [pending, setPending] = useState(false);

  async function run<T>(action: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
    setPending(true);
    try {
      const result = await action();
      if (!result.ok) message.error(result.message);
      // Also refresh on failure: it usually means the screen was out of date.
      void refreshData();
      return result;
    } catch {
      const text = "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
      message.error(text);
      return { ok: false, code: "INTERNAL", message: text };
    } finally {
      setPending(false);
    }
  }

  return { run, pending, message };
}
