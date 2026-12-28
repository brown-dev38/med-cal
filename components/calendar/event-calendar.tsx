"use client";

import { ClockCircleOutlined, EditOutlined, PlusOutlined, RollbackOutlined, WarningOutlined } from "@ant-design/icons";
import FullCalendar, { useCalendarController } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import listPlugin from "@fullcalendar/react/list";
import thLocale from "@fullcalendar/react/locales/th";
import classicTheme from "@fullcalendar/react/themes/classic";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { dateKey, TIME_ZONE, timeKey } from "@/lib/time";
import type { BookingDto } from "@/lib/types";
import { toEvents } from "./events";

interface Props {
  bookings: BookingDto[];
  selectedDate: string;
  canBook: boolean;
  onSelectDate: (date: string) => void;
  onRangeChange: (start: string, end: string) => void;
  onOpen: (id: number) => void;
  onAdd: (date: string) => void;
}

const ORANGE = "#ea580c";

/** Colour says which unit; texture says which status. */
function pillStyle(b: BookingDto): CSSProperties {
  const color = b.unit.colorHex;
  switch (b.status) {
    case "APPROVED":
      return { background: color, border: `1px solid ${color}`, color: "#fff" };
    case "PENDING":
      return { background: `${color}24`, border: `1.5px dashed ${color}`, color: "#1e293b" };
    case "REVISION":
      return { background: `${color}1f`, border: `1.5px solid ${ORANGE}`, color: "#9a3412" };
    case "DRAFT":
      return { background: "#fff", border: `1px dotted ${color}`, color: "#475569" };
    default:
      return {
        background: `${color}14`, border: "1px solid #cbd5e1", color: "#64748b",
        opacity: 0.7, textDecoration: "line-through",
      };
  }
}

const STATUS_ICON: Partial<Record<BookingDto["status"], React.ReactNode>> = {
  PENDING: <ClockCircleOutlined />,
  REVISION: <RollbackOutlined />,
  DRAFT: <EditOutlined />,
};

function EventPill({ booking: b, showTime }: { booking: BookingDto; showTime: boolean }) {
  return (
    <div
      className="flex h-full w-full min-w-0 cursor-pointer items-start gap-1 overflow-hidden rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium"
      style={pillStyle(b)}
      title={b.title}
    >
      {STATUS_ICON[b.status]}
      <span className="min-w-0 flex-1 truncate">
        {showTime && !b.isAllDay && <span className="mr-1 opacity-80">{timeKey(b.startAt)}</span>}
        {b.title}
      </span>
      {b.conflictCount > 0 && <WarningOutlined title="เวลาชนกัน" />}
    </div>
  );
}

export default function EventCalendar({
  bookings, selectedDate, canBook, onSelectDate, onRangeChange, onOpen, onAdd,
}: Props) {
  const controller = useCalendarController();
  const [isWeek, setIsWeek] = useState(false);

  // Follow the agenda panel when it steps outside the period on screen.
  useEffect(() => {
    const view = controller.view;
    if (!view) return;
    if (selectedDate < dateKey(view.currentStart) || selectedDate >= dateKey(view.currentEnd))
      controller.gotoDate(selectedDate);
  }, [controller, selectedDate]);

  const events = useMemo(() => toEvents(bookings), [bookings]);

  return (
    <FullCalendar
      controller={controller}
      className="med-calendar"
      scopeClass="med-calendar"
      plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin, classicTheme]}
      locale={thLocale}
      timeZone={TIME_ZONE}
      firstDay={0}
      initialView="dayGridMonth"
      initialDate={selectedDate}
      // The week grid scrolls through all 24 hours; the other views grow to fit.
      height={isWeek ? 720 : "auto"}
      fixedWeekCount={false}
      buttonGroupClass="rounded-md ring-1 ring-slate-200"
      headerToolbar={{
        start: "prev,today,next",
        center: "title",
        end: "dayGridMonth,timeGridWeek,listMonth",
      }}
      eventDisplay="block"
      eventOrder="-allDay,start,title"
      dayMaxEvents={3}
      moreLinkText={(count: number) => `+ อีก ${count} กิจกรรม`}
      events={events}
      eventColor="transparent"
      views={{
        dayGrid: {
          eventContent: ({ event }) => <EventPill booking={event.extendedProps.booking} showTime />,
          dayCellTopContent: ({ date, dayNumberText, isToday }) => {
            const key = dateKey(date);
            return (
              <span className="flex w-full items-center justify-between gap-1">
                <span
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday ? "bg-indigo-600 text-white" : ""
                  }`}
                >
                  {dayNumberText}
                </span>
                {canBook && (
                  <button
                    type="button"
                    aria-label={`จองกิจกรรมวันที่ ${key}`}
                    className="hidden h-5 w-5 cursor-pointer items-center justify-center rounded text-[11px] text-indigo-500 opacity-40 hover:bg-indigo-100 hover:opacity-100 focus-visible:opacity-100 sm:flex"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdd(key);
                    }}
                  >
                    <PlusOutlined />
                  </button>
                )}
              </span>
            );
          },
        },
        timeGrid: {
          scrollTime: "07:00:00",
          eventContent: ({ event }) => (
            <EventPill booking={event.extendedProps.booking} showTime={false} />
          ),
        },
        list: {
          eventContent: ({ event, timeText }) => (
            <div className="flex w-full min-w-0 items-center gap-3">
              <span className="w-24 shrink-0 text-xs text-slate-600">
                {event.allDay ? "เต็มวัน" : timeText}
              </span>
              <div className="min-w-0 flex-1">
                <EventPill booking={event.extendedProps.booking} showTime={false} />
              </div>
            </div>
          ),
        },
      }}
      dayCellClass={({ date }) =>
        dateKey(date) === selectedDate ? "bg-indigo-50 ring-2 ring-inset ring-indigo-500" : ""
      }
      dayLaneClass={({ date }) => (dateKey(date) === selectedDate ? "bg-indigo-50/60" : "")}
      nowIndicator
      dateClick={({ date, dateStr }) => onSelectDate(dateStr ? dateStr.slice(0, 10) : dateKey(date))}
      eventClick={({ event, jsEvent }) => {
        jsEvent.preventDefault();
        onSelectDate(dateKey(event.extendedProps.booking.startAt));
        onOpen(Number(event.id));
      }}
      datesSet={({ view }) => {
        setIsWeek(view.type === "timeGridWeek");
        onRangeChange(dateKey(view.currentStart), dateKey(view.currentEnd));
      }}
    />
  );
}
