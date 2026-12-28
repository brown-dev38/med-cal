"use client";

import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Form, Modal, Popconfirm, Table, Tag, type TableColumnsType } from "antd";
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
  /** Adds a delete button to every row. */
  remove?: (id: number) => Promise<ActionResult<void>>;
  children: (row: Row | null) => ReactNode;
}

/** List + create/edit dialog shared by the master-data pages. */
export function CrudTable<Row extends { id: number }, Input extends object>(
  p: Props<Row, Input>,
) {
  const [editing, setEditing] = useState<{ row: Row | null } | null>(null);
  const { run, pending, message } = useAction();

  async function onRemove(id: number) {
    if ((await run(() => p.remove!(id))).ok) message.success(`ลบ${p.noun}แล้ว`);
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
              <>
                <Button type="link" size="small" onClick={() => setEditing({ row })}>
                  แก้ไข
                </Button>
                {p.remove && (
                  <Popconfirm
                    title={`ลบ${p.noun}นี้?`}
                    okText="ลบ"
                    cancelText="ยกเลิก"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => onRemove(row.id)}
                  >
                    <Button type="link" size="small" danger disabled={pending}>
                      ลบ
                    </Button>
                  </Popconfirm>
                )}
              </>
            ),
          },
        ]}
      />
      {editing && (
        <EditModal key={editing.row?.id ?? "new"} {...p} row={editing.row} onClose={() => setEditing(null)} />
      )}
    </section>
  );
}

/** Mounted for one record at a time, because a reused form keeps the previous record's values. */
function EditModal<Row extends { id: number }, Input extends object>({
  row, onClose, ...p
}: Props<Row, Input> & { row: Row | null; onClose: () => void }) {
  const [form] = Form.useForm<Input>();
  const { run, pending, message } = useAction();

  async function onFinish(values: Input) {
    const result = await run(() => p.save(row?.id ?? null, values));
    if (result.ok) {
      message.success(`บันทึก${p.noun}แล้ว`);
      onClose();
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
    <Modal
      open
      title={row ? `แก้ไข${p.noun}` : `เพิ่ม${p.noun}`}
      okText="บันทึก"
      cancelText="ปิด"
      confirmLoading={pending}
      onOk={form.submit}
      onCancel={onClose}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={p.toForm(row)}
        onFinish={onFinish}
      >
        {p.children(row)}
      </Form>
    </Modal>
  );
}

export const ActiveTag = ({ active }: { active: boolean }) => (
  <Tag color={active ? "green" : "default"}>{active ? "ใช้งาน" : "ปิดใช้งาน"}</Tag>
);
