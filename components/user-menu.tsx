"use client";

import { DownOutlined, LoginOutlined, UserOutlined } from "@ant-design/icons";
import { Button, Dropdown, type MenuProps } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { ROLE_LABEL } from "@/lib/labels";
import type { RoleCode } from "@/lib/types";
import { useAction } from "./use-action";

export function UserMenu({ user }: { user: { fullName: string; role: RoleCode } | null }) {
  const router = useRouter();
  const { run, pending } = useAction();

  if (!user)
    return (
      <Link href="/login">
        <Button icon={<LoginOutlined />}>เข้าสู่ระบบ</Button>
      </Link>
    );

  const adminItems: MenuProps["items"] =
    user.role === "ADMIN"
      ? [
          { key: "/admin/units", label: "จัดการงานกิจกรรม" },
          { key: "/admin/locations", label: "จัดการสถานที่" },
          { key: "/admin/online-channels", label: "จัดการช่องทางออนไลน์" },
          { key: "/admin/holidays", label: "จัดการวันหยุด" },
          { key: "/admin/users", label: "จัดการผู้ใช้งาน" },
          { key: "/admin/audit-log", label: "บันทึกการใช้งาน (Audit log)" },
          { type: "divider" },
        ]
      : [];

  async function onClick({ key }: { key: string }) {
    if (key !== "logout") return router.push(key);
    // A full load drops every cached response that belonged to this user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if ((await run(logout)).ok) window.location.assign("/calendar");
  }

  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        items: [
          { key: "/calendar", label: "ปฏิทิน" },
          { key: "/account", label: "บัญชีของฉัน" },
          ...adminItems,
          { key: "logout", label: "ออกจากระบบ", danger: true },
        ],
        onClick,
      }}
    >
      <Button icon={<UserOutlined />} loading={pending} aria-label="เมนูผู้ใช้">
        <span className="hidden sm:inline">
          {user.fullName} · {ROLE_LABEL[user.role]}
        </span>
        <DownOutlined className="text-[10px]" />
      </Button>
    </Dropdown>
  );
}
