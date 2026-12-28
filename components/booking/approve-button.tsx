"use client";

import { CheckOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import type { BookingDto } from "@/lib/types";

export function ApproveButton({
  booking,
  pending,
  onApprove,
  size,
  children = "อนุมัติ",
}: {
  booking: BookingDto;
  pending: boolean;
  onApprove: () => void;
  size?: "small";
  children?: string;
}) {
  return (
    <Tooltip title={booking.hasHardConflict && "มีรายการที่อนุมัติแล้วในห้องและเวลานี้"}>
      <Button
        color="green"
        variant="solid"
        size={size}
        icon={<CheckOutlined />}
        disabled={booking.hasHardConflict}
        loading={pending}
        onClick={onApprove}
      >
        {children}
      </Button>
    </Tooltip>
  );
}
