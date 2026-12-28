"use client";

import { ColorPicker, Form, Input, Switch } from "antd";
import { saveUnit } from "@/app/actions/admin";
import { UnitBadge } from "@/components/booking/badges";
import type { UnitInput } from "@/lib/schemas";
import type { UnitDto } from "@/lib/types";
import { ActiveTag, CrudTable } from "./crud-table";

export function UnitsAdmin({ rows }: { rows: UnitDto[] }) {
  return (
    <CrudTable<UnitDto, UnitInput>
      title="งานกิจกรรม"
      noun="งานกิจกรรม"
      rows={rows}
      save={saveUnit}
      toForm={(u) =>
        u
          ? { code: u.code, name: u.name, colorHex: u.colorHex, isActive: u.isActive }
          : { colorHex: "#2563eb", isActive: true }
      }
      columns={[
        { title: "รหัส", dataIndex: "code" },
        { title: "ชื่องานและสี", render: (_, u) => <UnitBadge unit={u} /> },
        { title: "สถานะ", render: (_, u) => <ActiveTag active={u.isActive} /> },
      ]}
    >
      {() => (
        <>
          <Form.Item name="code" label="รหัสงาน" rules={[{ required: true, message: "กรุณาระบุรหัสงาน" }]}>
            <Input maxLength={30} placeholder="เช่น STUDENT" />
          </Form.Item>
          <Form.Item name="name" label="ชื่องาน" rules={[{ required: true, message: "กรุณาระบุชื่องาน" }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item
            name="colorHex"
            label="สีบนปฏิทิน (ตัวอักษรเป็นสีขาว ควรเลือกสีเข้ม)"
            getValueFromEvent={(color: { toHexString: () => string }) => color.toHexString()}
          >
            <ColorPicker disabledAlpha showText />
          </Form.Item>
          <Form.Item name="isActive" label="เปิดใช้งาน" valuePropName="checked">
            <Switch />
          </Form.Item>
        </>
      )}
    </CrudTable>
  );
}
