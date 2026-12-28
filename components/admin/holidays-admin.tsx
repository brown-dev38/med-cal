"use client";

import { Form, Input } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { deleteHoliday, saveHoliday } from "@/app/actions/admin";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { formatThaiDate, thaiDayName } from "@/lib/time";
import type { HolidayDto } from "@/lib/types";
import { CrudTable } from "./crud-table";

interface HolidayForm {
  date: Dayjs;
  name: string;
}

export function HolidaysAdmin({ rows }: { rows: HolidayDto[] }) {
  return (
    <CrudTable<HolidayDto, HolidayForm>
      title="วันหยุดราชการ"
      noun="วันหยุด"
      rows={rows}
      save={(id, { date, name }) => saveHoliday(id, { date: date.format("YYYY-MM-DD"), name })}
      remove={deleteHoliday}
      toForm={(h) => (h ? { date: dayjs(h.date), name: h.name } : {})}
      columns={[
        {
          title: "วันที่",
          render: (_, h) => `${thaiDayName(h.date)}ที่ ${formatThaiDate(h.date)}`,
        },
        { title: "ชื่อวันหยุด", dataIndex: "name" },
      ]}
    >
      {() => (
        <>
          <Form.Item name="date" label="วันที่" rules={[{ required: true, message: "กรุณาเลือกวันที่" }]}>
            <ThaiDatePicker allowClear={false} />
          </Form.Item>
          <Form.Item name="name" label="ชื่อวันหยุด" rules={[{ required: true, message: "กรุณาระบุชื่อวันหยุด" }]}>
            <Input maxLength={150} />
          </Form.Item>
        </>
      )}
    </CrudTable>
  );
}
