"use client";

import { Button, Form, Input } from "antd";
import { login } from "@/app/actions/auth";
import { useAction } from "./use-action";

export function LoginForm() {
  const { run, pending } = useAction();

  async function onFinish(values: { email: string; password: string }) {
    // A full load replaces responses cached while browsing as a guest.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if ((await run(() => login(values))).ok) window.location.assign("/calendar");
  }

  return (
    <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
      <Form.Item
        name="email"
        label="อีเมล"
        rules={[{ required: true, type: "email", message: "กรุณาระบุอีเมลให้ถูกต้อง" }]}
      >
        <Input autoComplete="username" inputMode="email" />
      </Form.Item>
      <Form.Item
        name="password"
        label="รหัสผ่าน"
        rules={[{ required: true, message: "กรุณาระบุรหัสผ่าน" }]}
      >
        <Input.Password autoComplete="current-password" />
      </Form.Item>
      <Button type="primary" htmlType="submit" block loading={pending}>
        เข้าสู่ระบบ
      </Button>
    </Form>
  );
}
