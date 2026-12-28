"use client";

import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import thLocale from "@fullcalendar/react/locales/th";
import classicTheme from "@fullcalendar/react/themes/classic";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import { memo, useMemo } from "react";
import { dayBackground, dayNumberColor, type Holidays } from "@/components/calendar/day-style";
import { toEvents } from "@/components/calendar/events";
import { dateKey, TIME_ZONE, timeKey } from "@/lib/time";
import type { BookingDto } from "@/lib/types";

interface Props {
  bookings: BookingDto[];
  holidays: Holidays;
  /** First day of the month on screen. */
  month: string;
  today: string;
  /** The day whose activities are listed beside the calendar. */
  selected: string;
  onSelectDate: (date: string) => void;
  onOpen: (id: number) => void;
}

/** Month grid that fills its container. Text is sized in --tv, see globals.css. */
function DisplayCalendar({ bookings, holidays, month, today, selected, onSelectDate, onOpen }: Props) {
  const events = useMemo(() => toEvents(bookings), [bookings]);
  return (
    <FullCalendar
      key={month}
      className="med-calendar tv-calendar"
      plugins={[dayGridPlugin, interactionPlugin, classicTheme]}
      locale={thLocale}
      timeZone={TIME_ZONE}
      firstDay={0}
      initialView="dayGridMonth"
      initialDate={month}
      headerToolbar={false}
      height="100%"
      fixedWeekCount={false}
      eventDisplay="block"
      eventOrder="-allDay,start,title"
      dayMaxEvents
      moreLinkContent={({ num }) => (
        <span className="text-[length:calc(var(--tv)*0.9)] font-semibold text-slate-700">
          + อีก {num} กิจกรรม
        </span>
      )}
      dayHeaderContent={({ text }) => (
        <span className="text-[length:var(--tv)] font-semibold">{text}</span>
      )}
      events={events}
      eventColor="transparent"
      eventContent={({ event }) => {
        const b: BookingDto = event.extendedProps.booking;
        return (
          <div
            className="w-full truncate rounded-[0.3em] px-[0.4em] text-[length:calc(var(--tv)*0.95)] leading-[1.55] font-medium text-white"
            style={{ backgroundColor: b.unit.colorHex }}
          >
            {!b.isAllDay && <span className="mr-[0.35em] opacity-85">{timeKey(b.startAt)}</span>}
            {b.title}
          </div>
        );
      }}
      dayCellTopInnerClass="w-full min-w-0"
      dayCellTopContent={({ date, dayNumberText }) => {
        const key = dateKey(date);
        return (
          <span className="flex w-full min-w-0 items-center gap-[0.3em]">
            <span className="min-w-0 flex-1 truncate text-left text-[length:calc(var(--tv)*0.9)] font-semibold text-red-600">
              {holidays.get(key)}
            </span>
            <span
              className={`flex h-[1.7em] min-w-[1.7em] items-center justify-center rounded-full text-[length:calc(var(--tv)*1.05)] font-bold ${
                key === today ? "bg-indigo-600 text-white" : dayNumberColor(key, holidays)
              }`}
            >
              {dayNumberText}
            </span>
          </span>
        );
      }}
      dayCellClass={({ date }) => {
        const key = dateKey(date);
        return `cursor-pointer ${
          key === selected
            ? "bg-indigo-50 ring-[0.15em] ring-inset ring-indigo-500"
            : dayBackground(key, holidays)
        }`;
      }}
      dateClick={({ date, dateStr }) => onSelectDate(dateStr ? dateStr.slice(0, 10) : dateKey(date))}
      eventClick={({ event, jsEvent }) => {
        jsEvent.preventDefault();
        onOpen(Number(event.id));
      }}
      moreLinkClick={({ date }) => {
        onSelectDate(dateKey(date));
        // Any truthy value that is not a string keeps the calendar's own popover closed.
        return true as never;
      }}
    />
  );
}

export default memo(DisplayCalendar);
