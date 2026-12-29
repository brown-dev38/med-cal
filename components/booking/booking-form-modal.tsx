"use client";

import { DeleteOutlined, FilePdfOutlined, SendOutlined, UploadOutlined } from "@ant-design/icons";
import {
  Alert, Button, Checkbox, Form, Input, Modal, Popconfirm, Select, TimePicker, Upload,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { createBooking, deleteAttachment, updateBooking } from "@/app/actions/bookings";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { useAction } from "@/components/use-action";
import type { SaveIntent } from "@/lib/booking-rules";
import { refreshData } from "@/lib/client";
import { STATUS_META } from "@/lib/labels";
import { bookingSchema, fieldErrors, type BookingInput } from "@/lib/schemas";
import { dateKey, formatDateSpan, formatTimeSpan, lastDateKey, timeKey, toRange } from "@/lib/time";
import type { BookingDetail, ConflictResult, MasterData } from "@/lib/types";
import { MAX_FILE_SIZE, MAX_FILES } from "@/lib/upload-limits";

dayjs.extend(customParseFormat);

interface FormValues {
  title: string;
  activityUnitId?: number;
  locationId?: number;
  onlineLocationId?: number;
  meetingUrl?: string;
  startDate: Dayjs;
  endDate: Dayjs;
  startTime: Dayjs | null;
  endTime: Dayjs | null;
  isAllDay: boolean;
  description: string;
}

interface Props {
  booking: BookingDetail | null;
  date: string;
  master: MasterData;
  /** null means every unit (ADMIN). */
  unitIds: number[] | null;
  onClose: () => void;
  onSaved: (date: string) => void;
}

const time = (value: string) => dayjs(value, "HH:mm");

function initialValues(b: BookingDetail | null, date: string): Partial<FormValues> {
  if (!b)
    return {
      startDate: dayjs(date), endDate: dayjs(date),
      startTime: time("09:00"), endTime: time("12:00"),
      isAllDay: false, description: "",
    };
  return {
    title: b.title,
    activityUnitId: b.unit.id,
    locationId: b.location.id,
    onlineLocationId: b.onlineLocation?.id,
    meetingUrl: b.meetingUrl ?? "",
    startDate: dayjs(dateKey(b.startAt)),
    // An event ending at 00:00 really ends on that later date; only all-day is exclusive.
    endDate: dayjs(b.isAllDay ? lastDateKey(b.endAt) : dateKey(b.endAt)),
    startTime: time(b.isAllDay ? "09:00" : timeKey(b.startAt)),
    endTime: time(b.isAllDay ? "12:00" : timeKey(b.endAt)),
    isAllDay: b.isAllDay,
    description: b.description ?? "",
  };
}

const schedule = (v: Partial<FormValues>) => ({
  startDate: v.startDate?.format("YYYY-MM-DD") ?? "",
  endDate: v.endDate?.format("YYYY-MM-DD") ?? "",
  startTime: v.startTime?.format("HH:mm") ?? "",
  endTime: v.endTime?.format("HH:mm") ?? "",
  isAllDay: v.isAllDay ?? false,
});

function conflictUrl(v: Partial<FormValues> | undefined, bookingId?: number) {
  if (!v?.locationId || !v.startDate || !v.endDate) return null;
  if (!v.isAllDay && (!v.startTime || !v.endTime)) return null;
  const { startAt, endAt } = toRange(schedule(v));
  if (endAt <= startAt) return null;
  const params = new URLSearchParams({
    locationId: String(v.locationId),
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    isAllDay: String(v.isAllDay ?? false),
  });
  if (bookingId) params.set("bookingId", String(bookingId));
  return `/api/bookings/conflicts?${params}`;
}

function useDebounced<T>(value: T, delay: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export function BookingFormModal({ booking, date, master, unitIds, onClose, onSaved }: Props) {
  const [form] = Form.useForm<FormValues>();
  const values = Form.useWatch([], form) as Partial<FormValues> | undefined;
  const { run, message } = useAction();
  const [saving, setSaving] = useState<SaveIntent | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [existing, setExisting] = useState(booking?.attachments ?? []);

  const url = conflictUrl(values, booking?.id);
  const settledUrl = useDebounced(url, 300);
  // Never show a warning that belongs to values the user has already changed.
  const check = useSWR<ConflictResult, Error>(url === settledUrl ? settledUrl : null);

  const units = master.units.filter((u) => !unitIds || unitIds.includes(u.id));
  const unitOptions = units.map((u) => ({ value: u.id, label: u.name }));
  const roomOptions = master.locations
    .filter((l) => !l.isOnline)
    .map((l) => ({
      value: l.id,
      label: l.capacity ? `${l.name} (${l.capacity} ที่นั่ง)` : l.name,
    }));
  const onlineOptions = master.locations
    .filter((l) => l.isOnline)
    .map((l) => ({ value: l.id, label: l.name }));
  // Keep showing a unit or room that was deactivated after this was booked.
  if (booking && !unitOptions.some((o) => o.value === booking.unit.id))
    unitOptions.push({ value: booking.unit.id, label: booking.unit.name });
  const keep = (options: typeof onlineOptions, used?: { id: number; name: string } | null) => {
    if (used && !options.some((o) => o.value === used.id))
      options.push({ value: used.id, label: used.name });
  };
  keep(booking?.location.isOnline ? onlineOptions : roomOptions, booking?.location);
  keep(onlineOptions, booking?.onlineLocation);
  const locationOptions = [
    { label: "สถานที่ / ห้องประชุม", options: roomOptions },
    { label: "ออนไลน์อย่างเดียว (ไม่ใช้ห้อง)", options: onlineOptions },
  ].filter((group) => group.options.length);
  const locationId = values ? values.locationId : booking?.location.id;
  const location =
    master.locations.find((l) => l.id === locationId) ??
    (booking?.location.id === locationId ? booking?.location : undefined);
  const hasOnline =
    location?.isOnline || !!(values ? values.onlineLocationId : booking?.onlineLocation);

  async function save(intent: SaveIntent) {
    const v = form.getFieldsValue();
    const times = schedule(v);
    const payload = {
      title: v.title ?? "",
      activityUnitId: v.activityUnitId,
      locationId: v.locationId,
      // Fields that are not on screen are not sent, so they are cleared.
      onlineLocationId: v.onlineLocationId ?? null,
      meetingUrl: v.meetingUrl ?? "",
      description: v.description ?? "",
      intent,
      ...times,
      // Unused for all-day bookings, but the schema still expects a valid time.
      ...(times.isAllDay ? { startTime: "00:00", endTime: "00:00" } : {}),
    };
    const parsed = bookingSchema.safeParse(payload);
    showErrors(parsed.success ? {} : fieldErrors(parsed.error));
    if (!parsed.success) return;

    setSaving(intent);
    try {
      await submit(parsed.data);
    } finally {
      setSaving(null);
    }
  }

  function showErrors(errors: Record<string, string>) {
    const names = [
      "title", "activityUnitId", "locationId", "onlineLocationId", "meetingUrl", "startDate",
      "endDate", "startTime", "endTime", "description",
    ] as const;
    form.setFields(names.map((name) => ({ name, errors: errors[name] ? [errors[name]] : [] })));
  }

  async function submit(input: BookingInput) {
    const result = booking
      ? await run(() => updateBooking(booking.id, input))
      : await run(() => createBooking(input));
    if (!result.ok) return showErrors(result.fieldErrors ?? {});

    const failed = await uploadAll(result.data.id);
    if (failed.length) {
      message.error(`บันทึกคำขอแล้ว แต่แนบไฟล์ไม่สำเร็จ: ${failed.join(", ")} กรุณาเปิดแก้ไขเพื่อลองใหม่`, 8);
      void refreshData();
    } else if ("needsReapproval" in result.data && result.data.needsReapproval)
      message.info("แก้ไขเวลา/สถานที่แล้ว — ส่งกลับให้ผู้ดูแลระบบอนุมัติใหม่", 5);
    else if (result.data.status === "DRAFT") message.success("บันทึกฉบับร่างแล้ว");
    else if (result.data.status === "APPROVED") message.success("บันทึกการแก้ไขแล้ว");
    else message.success("ส่งคำขอเรียบร้อยแล้ว (สถานะ: รออนุมัติ)");
    onSaved(input.startDate);
  }

  async function uploadAll(id: number) {
    const failed: string[] = [];
    for (const file of files) {
      const body = new FormData();
      body.set("file", file);
      try {
        const response = await fetch(`/api/bookings/${id}/attachments`, { method: "POST", body });
        if (response.ok) continue;
        const reason = await response.json().catch(() => null);
        failed.push(reason?.message ? `${file.name} (${reason.message})` : file.name);
      } catch {
        failed.push(file.name);
      }
    }
    if (files.length) void refreshData();
    return failed;
  }

  function addFile(file: File) {
    if (file.type !== "application/pdf") message.error("รองรับเฉพาะไฟล์ PDF");
    else if (file.size > MAX_FILE_SIZE) message.error("ไฟล์มีขนาดเกิน 10 MB");
    else
      setFiles((current) =>
        existing.length + current.length < MAX_FILES ? [...current, file] : current,
      );
    return false; // uploaded after the booking has been saved
  }

  async function removeExisting(id: number) {
    if (!(await run(() => deleteAttachment(id))).ok) return;
    setExisting((current) => current.filter((a) => a.id !== id));
    message.success("ลบไฟล์แนบแล้ว");
  }

  const allDay = values?.isAllDay ?? booking?.isAllDay ?? false;
  const required = { required: true };

  return (
    <Modal
      open
      width={560}
      title={booking ? "แก้ไขคำขอจองกิจกรรม" : "จองกิจกรรมใหม่"}
      onCancel={onClose}
      mask={{ closable: false }}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>ปิด</Button>
          {(!booking || booking.status === "DRAFT") && (
            <Button loading={saving === "draft"} disabled={!!saving} onClick={() => save("draft")}>
              บันทึกร่าง
            </Button>
          )}
          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={saving === "submit"}
            disabled={!!saving}
            onClick={() => save("submit")}
          >
            {booking?.status === "APPROVED" ? "บันทึกการแก้ไข" : "ส่งขออนุมัติ"}
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={(changed) =>
          form.setFields(
            Object.keys(changed).map((name) => ({ name: name as keyof FormValues, errors: [] })),
          )
        }
        initialValues={{
          ...initialValues(booking, date),
          ...(!booking && units.length === 1 ? { activityUnitId: units[0].id } : {}),
        }}
      >
        <Form.Item name="title" label="ชื่อกิจกรรม" {...required}>
          <Input maxLength={200} placeholder="เช่น ปฐมนิเทศนิสิตชั้นปีที่ 1" />
        </Form.Item>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Form.Item name="activityUnitId" label="งานกิจกรรม" {...required}>
            <Select options={unitOptions} placeholder="เลือกงาน" notFoundContent="ยังไม่ได้สังกัดงานใด" />
          </Form.Item>
          <Form.Item name="locationId" label="สถานที่ / ห้องประชุม" {...required}>
            <Select
              options={locationOptions}
              placeholder="เลือกสถานที่"
              showSearch={{ optionFilterProp: "label" }}
            />
          </Form.Item>
          <Form.Item name="startDate" label="วันที่เริ่ม" {...required}>
            <ThaiDatePicker
              allowClear={false}
              onChange={(next) => {
                const end = form.getFieldValue("endDate") as Dayjs | null;
                if (next && !Array.isArray(next) && (!end || end.isBefore(next, "day")))
                  form.setFieldValue("endDate", next);
              }}
            />
          </Form.Item>
          <Form.Item name="endDate" label="วันที่สิ้นสุด" {...required}>
            <ThaiDatePicker allowClear={false} minDate={values?.startDate} />
          </Form.Item>
          <Form.Item name="startTime" label="เวลาเริ่ม" {...required}>
            <TimePicker className="w-full" format="HH:mm" needConfirm={false} allowClear={false} disabled={allDay} />
          </Form.Item>
          <Form.Item name="endTime" label="เวลาสิ้นสุด" {...required}>
            <TimePicker className="w-full" format="HH:mm" needConfirm={false} allowClear={false} disabled={allDay} />
          </Form.Item>
        </div>
        <Form.Item name="isAllDay" valuePropName="checked">
          <Checkbox>กิจกรรมเต็มวัน</Checkbox>
        </Form.Item>

        <div className="mb-4 space-y-2" aria-live="polite">
          <ConflictAlert result={check.data} error={check.error} />
          {booking?.status === "APPROVED" && (
            <Alert
              type="info"
              showIcon
              title="หากแก้ไขวัน เวลา หรือสถานที่ สถานะจะกลับเป็น “รออนุมัติ” เพื่อให้ผู้ดูแลระบบตรวจสอบซ้ำ"
            />
          )}
        </div>

        {/* An online location already is the channel. */}
        {!location?.isOnline && (
          <Form.Item name="onlineLocationId" label="ช่องทางออนไลน์ (ถ้ามี)">
            <Select allowClear placeholder="ไม่ใช้" options={onlineOptions} />
          </Form.Item>
        )}
        {hasOnline && (
          <Form.Item name="meetingUrl" label="ลิงก์ประชุม (ถ้ามี)" extra="เห็นเฉพาะผู้ที่เข้าสู่ระบบ">
            <Input.TextArea
              autoSize={{ minRows: 3, maxRows: 8 }}
              maxLength={5000}
              placeholder="วางลิงก์ หรือข้อความเชิญประชุมทั้งหมด เช่น https://..."
            />
          </Form.Item>
        )}
        <Form.Item name="description" label="รายละเอียดเพิ่มเติม">
          <Input.TextArea rows={3} maxLength={5000} placeholder="ระบุวัตถุประสงค์ กลุ่มเป้าหมาย หรือหมายเหตุ..." />
        </Form.Item>

        <Form.Item label={`ไฟล์แนบ (PDF ไม่เกิน 10 MB, สูงสุด ${MAX_FILES} ไฟล์)`}>
          {existing.map((a) => (
            <div key={a.id} className="mb-1 flex items-center gap-2 text-xs">
              <FilePdfOutlined />
              <a href={`/api/attachments/${a.id}`} className="min-w-0 flex-1 truncate text-indigo-600">
                {a.fileName}
              </a>
              <Popconfirm title="ลบไฟล์นี้ทันที?" okText="ลบ" onConfirm={() => removeExisting(a.id)}>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`ลบ ${a.fileName}`} />
              </Popconfirm>
            </div>
          ))}
          <Upload
            accept="application/pdf"
            multiple
            beforeUpload={addFile}
            fileList={files.map((f, i) => ({ uid: String(i), name: f.name }))}
            onRemove={(file) => setFiles((current) => current.filter((_, i) => String(i) !== file.uid))}
          >
            <Button icon={<UploadOutlined />} disabled={existing.length + files.length >= MAX_FILES}>
              เลือกไฟล์
            </Button>
          </Upload>
        </Form.Item>
      </Form>
    </Modal>
  );
}

function ConflictAlert({ result, error }: { result?: ConflictResult; error?: Error }) {
  if (error) return <Alert type="warning" showIcon title={`ตรวจสอบเวลาชนกันไม่สำเร็จ: ${error.message}`} />;
  if (!result?.conflicts.length) return null;
  const { conflicts, hasHardConflict } = result;
  return (
    <Alert
      type={hasHardConflict ? "error" : "warning"}
      showIcon
      title={`พบการใช้ห้องซ้ำซ้อน ${conflicts.length} รายการ`}
      description={
        <div className="text-xs">
          <ul className="list-disc pl-4">
            {conflicts.slice(0, 3).map((c) => (
              <li key={c.id}>
                {c.title} — {formatDateSpan(c)} {formatTimeSpan(c)} ({STATUS_META[c.status].label})
              </li>
            ))}
          </ul>
          {conflicts.length > 3 && <p>และอีก {conflicts.length - 3} รายการ</p>}
          <p className="mt-1">
            {hasHardConflict
              ? "ห้องนี้มีกิจกรรมที่อนุมัติแล้ว คำขอจะอนุมัติไม่ได้จนกว่าจะเปลี่ยนเวลาหรือสถานที่"
              : "ยังส่งคำขอได้ แต่ผู้ดูแลระบบจะเห็นคำเตือนนี้ตอนพิจารณา"}
          </p>
        </div>
      }
    />
  );
}
