"use client";

import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Form, Modal, Table, Tag, type TableColumnsType } from "antd";
import { useState, type ReactNode } from "react";
import { useAction } from "@/components/use-action";
import type { ActionResult } from "@/lib/types";

interface Props<Row extends { id: number }, Input extends object> {
  title: string;
  noun: string;
  rows: Row[];
  columns: TableColumnsType<Row>;
  /** Form values for a row, or for a new record when `row` is null. */
  toForm: (row: Row | null) => Partial<Input>;
  save: (id: number | null, input: Input) => Promise<ActionResult<void>>;
  children: (row: Row | null) => ReactNode;
}

/** List + create/edit dialog shared by the three master-data pages. */
export function CrudTable<Row extends { id: number }, Input extends object>(
  p: Props<Row, Input>,
) {
  const [form] = Form.useForm<Input>();
  const [editing, setEditing] = useState<{ row: Row | null } | null>(null);
  const { run, pending, message } = useAction();

  async function onFinish(values: Input) {
    const result = await run(() => p.save(editing?.row?.id ?? null, values));
    if (result.ok) {
      message.success(`บันทึก${p.noun}แล้ว`);
      setEditing(null);
      return;
    }
    form.setFields(
      Object.entries(result.fieldErrors ?? {}).map(([name, error]) => ({
        name: name.split(".")[0] as never,
        errors: [error],
      })),
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
        <h1 className="font-bold text-slate-900">{p.title}</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ row: null })}>
          เพิ่ม{p.noun}
        </Button>
      </div>
      <Table<Row>
        rowKey="id"
        size="middle"
        scroll={{ x: 700 }}
        dataSource={p.rows}
        locale={{ emptyText: <Empty description={`ยังไม่มี${p.noun}`} /> }}
        pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }}
        columns={[
          ...p.columns,
          {
            title: "จัดการ",
            align: "right",
            render: (_, row) => (
              <Button type="link" size="small" onClick={() => setEditing({ row })}>
                แก้ไข
              </Button>
            ),
          },
        ]}
      />
      {editing && (
        <Modal
          open
          title={editing.row ? `แก้ไข${p.noun}` : `เพิ่ม${p.noun}`}
          okText="บันทึก"
          cancelText="ปิด"
          confirmLoading={pending}
          onOk={form.submit}
          onCancel={() => setEditing(null)}
        >
          <Form
            key={editing.row?.id ?? "new"}
            form={form}
            layout="vertical"
            preserve={false}
            initialValues={p.toForm(editing.row)}
            onFinish={onFinish}
          >
            {p.children(editing.row)}
          </Form>
        </Modal>
      )}
    </section>
  );
}

export const ActiveTag = ({ active }: { active: boolean }) => (
  <Tag color={active ? "green" : "default"}>{active ? "ใช้งาน" : "ปิดใช้งาน"}</Tag>
);
