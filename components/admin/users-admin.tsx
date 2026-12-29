"use client";

import { Checkbox, Form, Input, Select, Switch, Tag } from "antd";
import { saveUser } from "@/app/actions/admin";
import { UnitBadge } from "@/components/booking/badges";
import { ROLE_LABEL } from "@/lib/labels";
import type { UserInput } from "@/lib/schemas";
import { ROLE_CODES, type UnitDto, type UserDto } from "@/lib/types";
import { ActiveTag, CrudTable } from "./crud-table";

export function UsersAdmin({ rows, units }: { rows: UserDto[]; units: UnitDto[] }) {
  return (
    <CrudTable<UserDto, UserInput>
      title="ผู้ใช้งาน"
      noun="ผู้ใช้งาน"
      rows={rows}
      save={(id, input) => saveUser(id, { ...input, password: input.password || undefined })}
      toForm={(u) =>
        u
          ? {
              email: u.email, fullName: u.fullName, role: u.role,
              allUnits: u.allUnits, unitIds: u.unitIds, isActive: u.isActive,
            }
          : { role: "OFFICER", allUnits: false, unitIds: [], isActive: true }
      }
      columns={[
        { title: "ชื่อ-สกุล", dataIndex: "fullName" },
        { title: "อีเมล", dataIndex: "email" },
        { title: "บทบาท", render: (_, u) => ROLE_LABEL[u.role] },
        {
          title: "งานที่สังกัด",
          render: (_, u) =>
            u.allUnits ? (
              <Tag color="blue">ทุกงาน</Tag>
            ) : (
              <span className="flex flex-wrap gap-1">
                {units.filter((x) => u.unitIds.includes(x.id)).map((x) => <UnitBadge key={x.id} unit={x} />)}
              </span>
            ),
        },
        { title: "สถานะ", render: (_, u) => <ActiveTag active={u.isActive} /> },
      ]}
    >
      {(row) => (
        <>
          <Form.Item name="fullName" label="ชื่อ-สกุล" rules={[{ required: true, message: "กรุณาระบุชื่อ-สกุล" }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item
            name="email"
            label="อีเมล"
            rules={[{ required: true, type: "email", message: "กรุณาระบุอีเมลให้ถูกต้อง" }]}
          >
            <Input maxLength={191} autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="password"
            label={row ? "ตั้งรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)" : "รหัสผ่าน"}
            rules={[{ required: !row, min: 8, message: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร" }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="role" label="บทบาท">
            <Select options={ROLE_CODES.map((value) => ({ value, label: ROLE_LABEL[value] }))} />
          </Form.Item>
          <Form.Item name="allUnits" valuePropName="checked" className="mb-2">
            <Checkbox>สังกัดทุกงาน (รวมงานที่เพิ่มภายหลัง)</Checkbox>
          </Form.Item>
          <Form.Item noStyle dependencies={["allUnits"]}>
            {({ getFieldValue }) => (
              <Form.Item
                name="unitIds"
                label="งานที่สังกัด"
                extra="เจ้าหน้าที่จองได้เฉพาะงานที่สังกัด และแก้ไขได้เฉพาะกิจกรรมของตัวเอง ส่วนผู้ดูแลระบบทำได้ทั้งหมด"
              >
                <Select
                  mode="multiple"
                  disabled={getFieldValue("allUnits")}
                  showSearch={{ optionFilterProp: "label" }}
                  options={units.map((u) => ({ value: u.id, label: u.name }))}
                />
              </Form.Item>
            )}
          </Form.Item>
          <Form.Item name="isActive" label="เปิดใช้งาน" valuePropName="checked">
            <Switch />
          </Form.Item>
        </>
      )}
    </CrudTable>
  );
}
