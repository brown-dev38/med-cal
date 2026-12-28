"use client";

import { DatePicker, type DatePickerProps } from "antd";
import thTH from "antd/locale/th_TH";
import type { Dayjs } from "dayjs";

const base = thTH.DatePicker!;
const locale = {
  ...base,
  lang: { ...base.lang, yearFormat: "BBBB", cellYearFormat: "BBBB" },
} as DatePickerProps["locale"];

/** Shows Buddhist-era years. Typing is off because dayjs cannot parse them. */
export function ThaiDatePicker(props: DatePickerProps) {
  return (
    <DatePicker
      {...props}
      className="w-full"
      locale={locale}
      inputReadOnly
      format={(value: Dayjs) => value.format("D MMM BBBB")}
    />
  );
}
