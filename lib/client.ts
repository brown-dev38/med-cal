import { mutate } from "swr";

export async function fetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message ?? "โหลดข้อมูลไม่สำเร็จ");
  return body;
}

/** Refetch everything on screen after a change. */
export const refreshData = () =>
  mutate((key) => typeof key === "string" && key.startsWith("/api/"));
