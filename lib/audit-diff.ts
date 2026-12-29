import type { AuditChange } from "./types";

/** What a record looked like, as text people can read. */
export type AuditValues = Record<string, string | null>;

/** Never copied into the log: anyone reading it could use them. */
const PRIVATE = new Set(["password", "meetingUrl"]);
const MAX_LENGTH = 300;

export const onOff = (value: boolean) => (value ? "ใช่" : "ไม่ใช่");

const cut = (v: string | null) => (v && v.length > MAX_LENGTH ? `${v.slice(0, MAX_LENGTH)}…` : v);

export function diffValues(before: AuditValues | null, after: AuditValues | null): AuditChange[] {
  const changes: AuditChange[] = [];
  for (const field of Object.keys({ ...before, ...after })) {
    const from = before?.[field] ?? null;
    const to = after?.[field] ?? null;
    if (from === to) continue;
    changes.push(PRIVATE.has(field) ? { field } : { field, from: cut(from), to: cut(to) });
  }
  return changes;
}
