import { Skeleton } from "antd";
import { Suspense, type ReactNode } from "react";

/**
 * Used inside every admin page. In a shared layout it would not cover moving from one admin
 * page to another, because the layout stays mounted.
 */
export const AdminSuspense = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<Skeleton active paragraph={{ rows: 8 }} />}>{children}</Suspense>
);
