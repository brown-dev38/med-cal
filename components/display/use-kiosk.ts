"use client";

import { useEffect, useState } from "react";

/** Keeps the screen on where the browser allows it (HTTPS or localhost only). */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    // The browser drops the lock whenever the page is hidden.
    async function acquire() {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // Refused, for example by a power-saving mode. The page works without it.
      }
    }
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, []);
}

const INPUTS = ["pointermove", "pointerdown", "keydown", "wheel"] as const;

function onInput(handler: () => void) {
  for (const type of INPUTS) window.addEventListener(type, handler, { passive: true });
  return () => {
    for (const type of INPUTS) window.removeEventListener(type, handler);
  };
}

/** While `active`, calls `onIdle` once nobody has touched the page for `delay`. */
export function useIdle(active: boolean, onIdle: () => void, delay: number) {
  useEffect(() => {
    if (!active) return;
    let timer = setTimeout(onIdle, delay);
    const stop = onInput(() => {
      clearTimeout(timer);
      timer = setTimeout(onIdle, delay);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [active, onIdle, delay]);
}

/** True for a few seconds after the mouse, a finger or a key was used. */
export function useRecentInput(delay = 3000) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      setActive(true);
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), delay);
    };
    const stop = onInput(wake);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [delay]);
  return active;
}
