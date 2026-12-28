"use client";

import { Form, Input, InputNumber, Switch, Tag } from "antd";
import { saveLocation } from "@/app/actions/admin";
import type { LocationInput } from "@/lib/schemas";
import type { LocationDto } from "@/lib/types";
import { ActiveTag, CrudTable } from "./crud-table";

export function LocationsAdmin({ rows }: { rows: LocationDto[] }) {
  return (
    <CrudTable<LocationDto, LocationInput>
      title="สถานที่ / ห้องประชุม"
      noun="สถานที่"
      rows={rows}
      save={(id, input) => saveLocation(id, { ...input, capacity: input.capacity ?? null })}
      toForm={(l) =>
        l
          ? { name: l.name, capacity: l.capacity, isOnline: l.isOnline, isActive: l.isActive }
          : { capacity: null, isOnline: false, isActive: true }
      }
      columns={[
        { title: "ชื่อสถานที่", dataIndex: "name" },
        { title: "ความจุ", render: (_, l) => l.capacity?.toLocaleString("th-TH") ?? "–" },
        { title: "ประเภท", render: (_, l) => (l.isOnline ? <Tag color="blue">ออนไลน์</Tag> : "ในสถานที่") },
        { title: "สถานะ", render: (_, l) => <ActiveTag active={l.isActive} /> },
      ]}
    >
      {() => (
        <>
          <Form.Item name="name" label="ชื่อสถานที่" rules={[{ required: true, message: "กรุณาระบุชื่อสถานที่" }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="capacity" label="ความจุ (คน)">
            <InputNumber min={1} max={1_000_000} precision={0} className="w-full" />
          </Form.Item>
          <Form.Item
            name="isOnline"
            label="เป็นช่องทางออนไลน์"
            valuePropName="checked"
            extra="สถานที่ออนไลน์จองเวลาซ้อนกันได้ ระบบจะไม่ตรวจเวลาชนกัน"
          >
            <Switch />
          </Form.Item>
          <Form.Item name="isActive" label="เปิดใช้งาน" valuePropName="checked">
            <Switch />
          </Form.Item>
        </>
      )}
    </CrudTable>
  );
}
