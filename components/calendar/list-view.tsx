"use client";

import { SearchOutlined } from "@ant-design/icons";
import { Alert, Button, Empty, Input, Skeleton, Table } from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { OnlineBadge, StatusBadge, UnitBadge } from "@/components/booking/badges";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { addDays, formatDateSpan, formatTimeSpan } from "@/lib/time";
import type { BookingDto } from "@/lib/types";
import type { Period } from "./period";
import { bookingsUrl } from "./urls";

interface Props {
  period: Period;
  matches: (b: BookingDto) => boolean;
  onOpen: (id: number) => void;
}

export function ListView({ period, matches, onOpen }: Props) {
  const [from, setFrom] = useState(period.start);
  const [to, setTo] = useState(addDays(period.end, -1));
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, error, isLoading } = useSWR<BookingDto[], Error>(
    bookingsUrl(from, addDays(to, 1), search),
    { keepPreviousData: true },
  );

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
        <h2 className="font-bold text-slate-900">รายการกิจกรรมตามตัวกรอง</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <ThaiDatePicker
              aria-label="ตั้งแต่วันที่"
              allowClear={false}
              value={dayjs(from)}
              onChange={(v) => {
                if (!v || Array.isArray(v)) return;
                const next = v.format("YYYY-MM-DD");
                setFrom(next);
                if (to < next) setTo(next);
              }}
            />
            ถึง
            <ThaiDatePicker
              aria-label="ถึงวันที่"
              allowClear={false}
              value={dayjs(to)}
              minDate={dayjs(from)}
              maxDate={dayjs(from).add(1, "year")}
              onChange={(v) => v && !Array.isArray(v) && setTo(v.format("YYYY-MM-DD"))}
            />
          </div>
          <Input
            className="w-full sm:w-64"
            allowClear
            prefix={<SearchOutlined />}
            placeholder="ค้นหาชื่อกิจกรรม/สถานที่..."
            value={text}
            maxLength={200}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>
      {error ? (
        <Alert className="m-4" type="error" showIcon title={error.message} />
      ) : isLoading && !data ? (
        <Skeleton active className="p-5" />
      ) : (
        <Table<BookingDto>
          rowKey="id"
          size="middle"
          scroll={{ x: 900 }}
          dataSource={data?.filter(matches)}
          locale={{ emptyText: <Empty description="ไม่พบกิจกรรมที่ตรงกับเงื่อนไขการกรอง" /> }}
          pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }}
          columns={[
            {
              title: "วันที่ / เวลา",
              render: (_, b) => (
                <div className="text-xs">
                  <div className="font-semibold">{formatDateSpan(b)}</div>
                  <div className="text-slate-500">{formatTimeSpan(b)}</div>
                </div>
              ),
            },
            { title: "กิจกรรม", dataIndex: "title", className: "font-medium" },
            { title: "งานกิจกรรม", render: (_, b) => <UnitBadge unit={b.unit} /> },
            {
              title: "สถานที่",
              render: (_, b) => (
                <span className="flex flex-wrap items-center gap-1.5">
                  {b.location.name}
                  <OnlineBadge location={b.onlineLocation} />
                </span>
              ),
            },
            { title: "สถานะ", render: (_, b) => <StatusBadge status={b.status} /> },
            {
              title: "จัดการ",
              align: "right",
              render: (_, b) => (
                <Button type="link" size="small" onClick={() => onOpen(b.id)}>
                  ดูรายละเอียด
                </Button>
              ),
            },
          ]}
        />
      )}
    </section>
  );
}
