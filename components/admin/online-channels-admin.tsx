"use client";

import { Form, Input, Switch } from "antd";
import { saveLocation } from "@/app/actions/admin";
import type { LocationInput } from "@/lib/schemas";
import type { LocationDto } from "@/lib/types";
import { ActiveTag, CrudTable } from "./crud-table";

/** Online channels are locations with `isOnline`, so a booking can use one in place of a room. */
export function OnlineChannelsAdmin({ rows }: { rows: LocationDto[] }) {
  return (
    <CrudTable<LocationDto, LocationInput>
      title="ช่องทางออนไลน์"
      noun="ช่องทางออนไลน์"
      rows={rows}
      save={(id, input) => saveLocation(id, { ...input, capacity: null, isOnline: true })}
      toForm={(l) => (l ? { name: l.name, isActive: l.isActive } : { isActive: true })}
      columns={[
        { title: "ชื่อช่องทาง", dataIndex: "name" },
        { title: "สถานะ", render: (_, l) => <ActiveTag active={l.isActive} /> },
      ]}
    >
      {() => (
        <>
          <Form.Item
            name="name"
            label="ชื่อช่องทาง"
            rules={[{ required: true, message: "กรุณาระบุชื่อช่องทาง" }]}
            extra="ช่องทางออนไลน์จองเวลาซ้อนกันได้ ระบบจะไม่ตรวจเวลาชนกัน"
          >
            <Input maxLength={120} placeholder="เช่น Zoom, Microsoft Teams" />
          </Form.Item>
          <Form.Item name="isActive" label="เปิดใช้งาน" valuePropName="checked">
            <Switch />
          </Form.Item>
        </>
      )}
    </CrudTable>
  );
}
