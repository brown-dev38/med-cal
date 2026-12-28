"use client";

import { AntdRegistry } from "@ant-design/nextjs-registry";
import { App, ConfigProvider } from "antd";
import thTH from "antd/locale/th_TH";
import dayjs from "dayjs";
import "dayjs/locale/th";
import buddhistEra from "dayjs/plugin/buddhistEra";
import type { ReactNode } from "react";
import { SWRConfig } from "swr";
import { fetcher } from "@/lib/client";

dayjs.extend(buddhistEra);
dayjs.locale("th");

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AntdRegistry layer>
      <ConfigProvider
        locale={thTH}
        theme={{
          token: {
            colorPrimary: "#4f46e5",
            borderRadius: 8,
            fontFamily: "var(--font-latin), var(--font-thai), system-ui, sans-serif",
          },
        }}
      >
        <App component={false}>
          <SWRConfig value={{ fetcher, shouldRetryOnError: false }}>{children}</SWRConfig>
        </App>
      </ConfigProvider>
    </AntdRegistry>
  );
}
