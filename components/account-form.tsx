"use client";

import { Button, Form, Input } from "antd";
import { saveAccount } from "@/app/actions/auth";
import { useAction } from "./use-action";

interface Values {
  fullName: string;
  email: string;
  newPassword?: string;
  confirmPassword?: string;
  currentPassword?: string;
}

export function AccountForm({ fullName, email }: { fullName: string; email: string }) {
  const [form] = Form.useForm<Values>();
  const { run, pending, message } = useAction();

  async function onFinish(v: Values) {
    const result = await run(() =>
      saveAccount({
        fullName: v.fullName,
        email: v.email,
        newPassword: v.newPassword || undefined,
        currentPassword: v.currentPassword || undefined,
      }),
    );
    if (result.ok) {
      message.success("บันทึกบัญชีแล้ว");
      form.resetFields(["newPassword", "confirmPassword", "currentPassword"]);
      return;
    }
    form.setFields(
      Object.entries(result.fieldErrors ?? {}).map(([name, error]) => ({
        name: name as keyof Values,
        errors: [error],
      })),
    );
  }

  return (
    <Form form={form} layout="vertical" initialValues={{ fullName, email }} onFinish={onFinish}>
      <Form.Item
        name="fullName"
        label="ชื่อ-สกุล"
        rules={[{ required: true, whitespace: true, message: "กรุณาระบุชื่อ-สกุล" }]}
      >
        <Input maxLength={150} autoComplete="name" />
      </Form.Item>
      <Form.Item
        name="email"
        label="อีเมล (ใช้เข้าสู่ระบบ)"
        rules={[{ required: true, type: "email", message: "กรุณาระบุอีเมลให้ถูกต้อง" }]}
      >
        <Input maxLength={191} autoComplete="username" inputMode="email" />
      </Form.Item>
      <Form.Item
        name="newPassword"
        label="รหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)"
        rules={[{ min: 8, message: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร" }]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Form.Item
        name="confirmPassword"
        label="ยืนยันรหัสผ่านใหม่"
        dependencies={["newPassword"]}
        rules={[
          ({ getFieldValue }) => ({
            validator: async (_, value) => {
              if ((value || "") !== (getFieldValue("newPassword") || ""))
                throw new Error("รหัสผ่านใหม่ไม่ตรงกัน");
            },
          }),
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Form.Item
        name="currentPassword"
        label="รหัสผ่านปัจจุบัน"
        extra="จำเป็นเมื่อเปลี่ยนอีเมลหรือรหัสผ่าน"
      >
        <Input.Password autoComplete="current-password" />
      </Form.Item>
      <Button type="primary" htmlType="submit" loading={pending}>
        บันทึก
      </Button>
    </Form>
  );
}
