"use client";

import {
  CalendarOutlined, DesktopOutlined, FilterOutlined, InboxOutlined, PlusOutlined, UnorderedListOutlined,
} from "@ant-design/icons";
import { Alert, Badge, Button, Segmented, Skeleton } from "antd";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { STATUS_META } from "@/lib/labels";
import { addDays, dateKey, lastDateKey, monthStart } from "@/lib/time";
import type { BookingDetail, BookingDto, BookingStatus, MasterData, RoleCode } from "@/lib/types";
import { DailyPanel } from "./daily-panel";
import { holidayMap } from "./day-style";
import { KpiCards } from "./kpi-cards";
import type { Period } from "./period";
import { bookingsUrl } from "./urls";

const EventCalendar = dynamic(() => import("./event-calendar"), {
  ssr: false,
  loading: () => <Skeleton active className="p-5" paragraph={{ rows: 12 }} />,
});

// Loaded when first opened, so the calendar itself appears sooner.
const ListView = dynamic(() => import("./list-view").then((m) => m.ListView));
const QueueView = dynamic(() => import("./queue-view").then((m) => m.QueueView));
const DetailModal = dynamic(() =>
  import("@/components/booking/detail-modal").then((m) => m.DetailModal),
);
const ConflictModal = dynamic(() =>
  import("@/components/booking/conflict-modal").then((m) => m.ConflictModal),
);
const BookingFormModal = dynamic(() =>
  import("@/components/booking/booking-form-modal").then((m) => m.BookingFormModal),
);

type Tab = "calendar" | "list" | "queue";
type Dialog =
  | { type: "detail"; id: number }
  | { type: "conflict"; id: number }
  | { type: "form"; booking: BookingDetail | null; date: string }
  | null;

const STAFF_STATUSES: BookingStatus[] = [
  "APPROVED", "PENDING", "REVISION", "DRAFT", "REJECTED", "CANCELLED",
];
const DEFAULT_STATUSES: BookingStatus[] = ["APPROVED", "PENDING", "REVISION", "DRAFT"];

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

const monthOf = (date: string): Period => ({
  start: monthStart(date),
  end: monthStart(date, 1),
  isYear: false,
});

interface Props {
  role: RoleCode;
  unitIds: number[];
  today: string;
}

export function CalendarWorkspace({ role, unitIds, today }: Props) {
  const staff = role !== "VIEWER";
  const [tab, setTab] = useState<Tab>("calendar");
  const [selectedDate, setSelectedDate] = useState(today);
  const [period, setPeriod] = useState(() => monthOf(today));
  // Hidden rather than shown units, so new or deactivated ones are never lost silently.
  const [hiddenUnits, setHiddenUnits] = useState<number[]>([]);
  const [statuses, setStatuses] = useState(staff ? DEFAULT_STATUSES : ["APPROVED" as const]);
  const [dialog, setDialog] = useState<Dialog>(null);

  const master = useSWR<MasterData, Error>("/api/master-data");
  const holidays = useMemo(() => holidayMap(master.data?.holidays), [master.data?.holidays]);
  // Wide enough for the days a month grid or a week view shows outside the month.
  const bookings = useSWR<BookingDto[], Error>(
    bookingsUrl(addDays(period.start, -7), addDays(period.end, 14)),
    { keepPreviousData: true, refreshInterval: 60_000 },
  );
  const queue = useSWR<BookingDto[], Error>(staff ? "/api/bookings/queue" : null, {
    refreshInterval: 60_000,
  });

  const matches = useCallback(
    (b: BookingDto) => !hiddenUnits.includes(b.unit.id) && statuses.includes(b.status),
    [hiddenUnits, statuses],
  );
  const visible = useMemo(() => (bookings.data ?? []).filter(matches), [bookings.data, matches]);
  const inPeriod = useMemo(
    () =>
      bookings.data?.filter(
        (b) => dateKey(b.startAt) < period.end && lastDateKey(b.endAt) >= period.start,
      ),
    [bookings.data, period],
  );
  const waiting = (queue.data ?? []).filter(
    (b) => b.status === "PENDING" || b.status === "REVISION",
  ).length;

  const showRange = useCallback((start: string, end: string, isYear: boolean) => {
    setPeriod(isYear ? { start, end, isYear } : monthOf(start));
    // Paging the calendar moves the agenda along with it.
    setSelectedDate((current) => {
      if (current >= start && current < end) return current;
      return today >= start && today < end ? today : start;
    });
  }, [today]);

  const openDetail = useCallback((id: number) => setDialog({ type: "detail", id }), []);
  const openConflicts = useCallback((id: number) => setDialog({ type: "conflict", id }), []);
  const openNew = useCallback(
    (date: string) => setDialog({ type: "form", booking: null, date }),
    [],
  );
  const close = () => setDialog(null);

  return (
    <div className="space-y-4">
      {staff && (
        <KpiCards
          bookings={inPeriod}
          period={period}
          onSelect={(status) => setStatuses(status ? [status] : STAFF_STATUSES)}
        />
      )}

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500">
              <FilterOutlined /> งานกิจกรรม:
            </span>
            {master.error && <span className="text-xs text-rose-600">{master.error.message}</span>}
            {!master.data && !master.error && <Skeleton.Button active size="small" />}
            {master.data?.units.map((u) => {
              const active = !hiddenUnits.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHiddenUnits((list) => toggle(list, u.id))}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                    active
                      ? "border-transparent text-white shadow-sm"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                  }`}
                  style={active ? { backgroundColor: u.colorHex } : undefined}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? "#fff" : u.colorHex }}
                  />
                  {u.name}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              options={[
                { value: "calendar", label: "ปฏิทิน", icon: <CalendarOutlined /> },
                { value: "list", label: "รายการ", icon: <UnorderedListOutlined /> },
                ...(staff
                  ? [
                      {
                        value: "queue" as const,
                        icon: <InboxOutlined />,
                        label: (
                          <span>
                            {role === "ADMIN" ? "คิวรออนุมัติ" : "คำขอของฉัน"}{" "}
                            <Badge count={waiting} size="small" color="#f59e0b" />
                          </span>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <Button
              icon={<DesktopOutlined />}
              href="/display"
              target="_blank"
              title="เปิดหน้าสำหรับแสดงบนจอทีวี"
            >
              Display
            </Button>
            {staff && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                disabled={!master.data}
                onClick={() => openNew(selectedDate)}
              >
                จองกิจกรรม
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500">สถานะ:</span>
            {(staff ? STAFF_STATUSES : (["APPROVED"] as const)).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statuses.includes(s)}
                onClick={() => setStatuses((list) => toggle<BookingStatus>(list, s))}
                className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium ${
                  statuses.includes(s)
                    ? STATUS_META[s].badge
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                {STATUS_META[s].label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-3 rounded-sm border border-slate-300 bg-slate-100" /> เสาร์-อาทิตย์
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-3 rounded-sm border border-rose-300 bg-rose-50" /> วันหยุดราชการ
            </span>
            {staff && (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-3 rounded-sm bg-indigo-600" /> สีทึบ = อนุมัติแล้ว
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-3 rounded-sm border border-dashed border-indigo-600 bg-indigo-50" />
                  เส้นประ = รออนุมัติ
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {bookings.error && tab === "calendar" && (
        <Alert
          type="error"
          showIcon
          title={bookings.error.message}
          action={<Button size="small" onClick={() => bookings.mutate()}>ลองใหม่</Button>}
        />
      )}

      {tab === "calendar" && (
        <div className="grid items-start gap-4 lg:grid-cols-12">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 lg:col-span-8">
            <EventCalendar
              bookings={visible}
              holidays={holidays}
              selectedDate={selectedDate}
              canBook={staff && !!master.data}
              onSelectDate={setSelectedDate}
              onRangeChange={showRange}
              onOpen={openDetail}
              onAdd={openNew}
            />
          </div>
          <DailyPanel
            className="lg:sticky lg:top-20 lg:col-span-4"
            bookings={visible}
            loading={!bookings.data && !bookings.error}
            date={selectedDate}
            holiday={holidays.get(selectedDate)}
            today={today}
            canBook={staff && !!master.data}
            onDateChange={setSelectedDate}
            onOpen={openDetail}
            onOpenConflicts={openConflicts}
            onAdd={openNew}
          />
        </div>
      )}
      {tab === "list" && <ListView period={period} matches={matches} onOpen={openDetail} />}
      {tab === "queue" && (
        <QueueView
          isAdmin={role === "ADMIN"}
          items={queue.data?.filter((b) => !hiddenUnits.includes(b.unit.id))}
          error={queue.error}
          onOpen={openDetail}
          onOpenConflicts={openConflicts}
        />
      )}

      {dialog?.type === "detail" && (
        <DetailModal
          key={dialog.id}
          id={dialog.id}
          onClose={close}
          onOpenConflicts={openConflicts}
          onEdit={(booking) =>
            setDialog({ type: "form", booking, date: dateKey(booking.startAt) })
          }
        />
      )}
      {dialog?.type === "conflict" && (
        <ConflictModal key={dialog.id} id={dialog.id} onClose={close} onOpenDetail={openDetail} />
      )}
      {dialog?.type === "form" && master.data && (
        <BookingFormModal
          key={dialog.booking?.id ?? "new"}
          booking={dialog.booking}
          date={dialog.date}
          master={master.data}
          unitIds={role === "ADMIN" ? null : unitIds}
          onClose={close}
          onSaved={(date) => {
            close();
            setSelectedDate(date);
          }}
        />
      )}
    </div>
  );
}
