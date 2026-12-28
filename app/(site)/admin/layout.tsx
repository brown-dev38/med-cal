import { Skeleton } from "antd";
import { Suspense } from "react";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <Suspense fallback={<Skeleton active paragraph={{ rows: 8 }} />}>{children}</Suspense>;
}
