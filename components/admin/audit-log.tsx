"use client";

import { SearchOutlined } from "@ant-design/icons";
import { Alert, Empty, Input, Select, Table, Tag } from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { AUDIT_ACTION_META, AUDIT_ENTITY_LABEL, AUDIT_FIELD_LABEL } from "@/lib/labels";
import { addDays, formatTimestamp, fromLocal } from "@/lib/time";
import {
  AUDIT_ACTIONS, AUDIT_ENTITIES,
  type AuditAction, type AuditChange, type AuditEntity, type AuditLogDto, type AuditPage,
} from "@/lib/types";

interface Filters {
  from: string;
  to: string;
  action?: AuditAction;
  entityType?: AuditEntity;
  search: string;
  page: number;
}

function auditUrl(f: Filters) {
  const params = new URLSearchParams({
    start: fromLocal(f.from).toISOString(),
    end: fromLocal(addDays(f.to, 1)).toISOString(),
    page: String(f.page),
  });
  if (f.action) params.set("action", f.action);
  if (f.entityType) params.set("entityType", f.entityType);
  if (f.search) params.set("search", f.search);
  return `/api/audit-log?${params}`;
}

export function AuditLog({ today, pageSize }: { today: string; pageSize: number }) {
  const [filters, setFilters] = useState<Filters>({
    from: addDays(today, -30), to: today, search: "", page: 1,
  });
  // Any new filter starts again from the first page.
  const change = (next: Partial<Filters>) => setFilters((f) => ({ ...f, page: 1, ...next }));

  const [text, setText] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      const search = text.trim();
      setFilters((f) => (f.search === search ? f : { ...f, search, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, error, isLoading } = useSWR<AuditPage, Error>(auditUrl(filters), {
    keepPreviousData: true,
  });

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="space-y-3 border-b border-slate-200 px-4 py-3.5">
        <h1 className="font-bold text-slate-900">บันทึกการใช้งาน (Audit log)</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <ThaiDatePicker
              aria-label="ตั้งแต่วันที่"
              allowClear={false}
              value={dayjs(filters.from)}
              onChange={(v) => {
                if (!v || Array.isArray(v)) return;
                const from = v.format("YYYY-MM-DD");
                change({ from, to: filters.to < from ? from : filters.to });
              }}
            />
            ถึง
            <ThaiDatePicker
              aria-label="ถึงวันที่"
              allowClear={false}
              value={dayjs(filters.to)}
              minDate={dayjs(filters.from)}
              onChange={(v) => v && !Array.isArray(v) && change({ to: v.format("YYYY-MM-DD") })}
            />
          </div>
          <Select
            className="w-44"
            aria-label="การกระทำ"
            allowClear
            placeholder="ทุกการกระทำ"
            value={filters.action}
            onChange={(action) => change({ action })}
            options={AUDIT_ACTIONS.map((value) => ({ value, label: AUDIT_ACTION_META[value].label }))}
          />
          <Select
            className="w-40"
            aria-label="ประเภทข้อมูล"
            allowClear
            placeholder="ทุกประเภท"
            value={filters.entityType}
            onChange={(entityType) => change({ entityType })}
            options={AUDIT_ENTITIES.map((value) => ({ value, label: AUDIT_ENTITY_LABEL[value] }))}
          />
          <Input
            className="w-full sm:w-64"
            allowClear
            prefix={<SearchOutlined />}
            placeholder="ค้นหาผู้ใช้ อีเมล หรือชื่อรายการ..."
            value={text}
            maxLength={200}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>
      {error ? (
        <Alert className="m-4" type="error" showIcon title={error.message} />
      ) : (
        <Table<AuditLogDto>
          rowKey="id"
          size="middle"
          scroll={{ x: 900 }}
          loading={isLoading}
          dataSource={data?.rows}
          locale={{ emptyText: <Empty description="ไม่พบบันทึกที่ตรงกับเงื่อนไข" /> }}
          pagination={{
            current: filters.page,
            pageSize,
            total: data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => `ทั้งหมด ${total.toLocaleString("th-TH")} รายการ`,
            onChange: (page) => setFilters((f) => ({ ...f, page })),
          }}
          expandable={{
            rowExpandable: (r) => r.changes.length > 0,
            expandedRowRender: (r) => <Changes items={r.changes} />,
          }}
          columns={[
            {
              title: "วันเวลา",
              render: (_, r) => <span className="text-xs">{formatTimestamp(r.createdAt)}</span>,
            },
            {
              title: "ผู้ใช้",
              render: (_, r) =>
                r.actorName ? (
                  <div className="text-xs">
                    <div className="font-semibold">{r.actorName}</div>
                    <div className="text-slate-500">{r.actorEmail}</div>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">ไม่ได้เข้าสู่ระบบ</span>
                ),
            },
            {
              title: "การกระทำ",
              render: (_, r) => (
                <Tag color={AUDIT_ACTION_META[r.action].color}>{AUDIT_ACTION_META[r.action].label}</Tag>
              ),
            },
            {
              title: "รายการ",
              render: (_, r) => (
                <div className="wrap-anywhere">
                  <span className="text-xs text-slate-500">{AUDIT_ENTITY_LABEL[r.entityType]}: </span>
                  {r.label}
                </div>
              ),
            },
            { title: "IP", render: (_, r) => <span className="text-xs">{r.ip ?? "–"}</span> },
          ]}
        />
      )}
    </section>
  );
}

function Changes({ items }: { items: AuditChange[] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
      {items.map((c) => (
        <div key={c.field} className="contents">
          <dt className="font-semibold text-slate-600">{AUDIT_FIELD_LABEL[c.field] ?? c.field}</dt>
          <dd className="wrap-anywhere whitespace-pre-wrap">
            {c.from === undefined ? (
              <span className="text-slate-500">มีการเปลี่ยนแปลง (ไม่บันทึกค่า)</span>
            ) : (
              <>
                {c.from !== null && <del className="text-rose-700">{c.from}</del>}
                {c.from !== null && " → "}
                {c.to === null ? "(ว่าง)" : <span className="text-emerald-700">{c.to}</span>}
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
