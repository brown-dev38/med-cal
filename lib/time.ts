/**
 * The only place that converts between UTC instants (database, API) and
 * Asia/Bangkok wall-clock values (forms, labels, day boundaries).
 * Thailand is UTC+7 all year, so a fixed offset is exact.
 */
export const TIME_ZONE = "Asia/Bangkok";
const OFFSET = "+07:00";
const OFFSET_MS = 7 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

type Instant = Date | string;

const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
const THAI_DAYS = [
  "วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์",
];

const local = (value: Instant) =>
  new Date(new Date(value).getTime() + OFFSET_MS).toISOString();

/** YYYY-MM-DD in Bangkok. */
export const dateKey = (value: Instant) => local(value).slice(0, 10);
/** HH:mm in Bangkok. */
export const timeKey = (value: Instant) => local(value).slice(11, 16);
/** For logs, where the second matters. */
export const formatTimestamp = (value: Instant) =>
  `${formatThaiDate(dateKey(value))} ${local(value).slice(11, 19)}`;
export const todayKey = () => dateKey(new Date());

export const fromLocal = (date: string, time = "00:00") =>
  new Date(`${date}T${time}:00${OFFSET}`);

/** For DATE columns, which Prisma reads and writes as midnight UTC. */
export const toDateColumn = (key: string) => new Date(`${key}T00:00:00Z`);
export const fromDateColumn = (value: Date) => value.toISOString().slice(0, 10);

export function addDays(key: string, days: number) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** First day of the month containing `key`, shifted by `offset` months. */
export function monthStart(key: string, offset = 0) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 10);
}

export interface ScheduleInput {
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  isAllDay: boolean;
}

/** Form values -> half-open range [startAt, endAt). All-day ends at the next midnight. */
export function toRange(s: ScheduleInput) {
  return s.isAllDay
    ? { startAt: fromLocal(s.startDate), endAt: fromLocal(addDays(s.endDate, 1)) }
    : { startAt: fromLocal(s.startDate, s.startTime), endAt: fromLocal(s.endDate, s.endTime) };
}

/** Last Bangkok day the range touches (the end instant itself is exclusive). */
export const lastDateKey = (endAt: Instant) =>
  dateKey(new Date(new Date(endAt).getTime() - 1));

interface Ranged {
  startAt: Instant;
  endAt: Instant;
  isAllDay: boolean;
}

export const occursOn = (b: Ranged, key: string) =>
  dateKey(b.startAt) <= key && key <= lastDateKey(b.endAt);

export function formatThaiDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return `${d} ${THAI_MONTHS[m - 1]} ${y + 543}`;
}

export function formatThaiMonth(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${THAI_MONTHS[m - 1]} ${y + 543}`;
}

export const formatThaiYear = (key: string) => `ปี ${Number(key.slice(0, 4)) + 543}`;

export const thaiDayName = (key: string) =>
  THAI_DAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];

export function formatDateSpan(b: Ranged) {
  const first = dateKey(b.startAt);
  const last = lastDateKey(b.endAt);
  return first === last
    ? formatThaiDate(first)
    : `${formatThaiDate(first)} – ${formatThaiDate(last)}`;
}

export const formatTimeSpan = (b: Ranged) =>
  b.isAllDay ? "เต็มวัน" : `${timeKey(b.startAt)}–${timeKey(b.endAt)}`;
