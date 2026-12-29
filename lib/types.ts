export const BOOKING_STATUSES = [
  "DRAFT", "PENDING", "REVISION", "APPROVED", "REJECTED", "CANCELLED",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const ROLE_CODES = ["ADMIN", "OFFICER", "VIEWER"] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

/** The person making a request. `id: null` is a visitor who has not signed in. */
export interface Actor {
  id: number | null;
  role: RoleCode;
  unitIds: number[];
}

export interface SessionUser extends Actor {
  id: number;
  fullName: string;
  email: string;
}

export interface UnitDto {
  id: number;
  code: string;
  name: string;
  colorHex: string;
  isActive: boolean;
}

export interface LocationDto {
  id: number;
  name: string;
  capacity: number | null;
  isOnline: boolean;
  isActive: boolean;
}

export interface UserDto {
  id: number;
  email: string;
  fullName: string;
  role: RoleCode;
  isActive: boolean;
  /** Belongs to every unit, whatever `unitIds` says. */
  allUnits: boolean;
  unitIds: number[];
}

export interface HolidayDto {
  id: number;
  /** YYYY-MM-DD */
  date: string;
  name: string;
}

export interface MasterData {
  units: UnitDto[];
  locations: LocationDto[];
  holidays: HolidayDto[];
}

export interface AttachmentDto {
  id: number;
  fileName: string;
  fileSize: number;
}

export interface BookingDto {
  id: number;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  status: BookingStatus;
  unit: { id: number; name: string; colorHex: string };
  location: { id: number; name: string; isOnline: boolean };
  /** Online channel used alongside `location`. */
  onlineLocation: { id: number; name: string } | null;
  /** Always null for visitors who have not signed in. */
  meetingUrl: string | null;
  creatorName: string;
  adminNote: string | null;
  conflictCount: number;
  hasHardConflict: boolean;
  canEdit: boolean;
  canCancel: boolean;
  canReview: boolean;
}

export interface BookingDetail extends BookingDto {
  attachments: AttachmentDto[];
  conflicts: BookingDto[];
}

export interface ConflictItem {
  id: number;
  title: string;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  status: BookingStatus;
  unitName: string;
  locationName: string;
}

export interface ConflictResult {
  hasHardConflict: boolean;
  conflicts: ConflictItem[];
}

export const AUDIT_ACTIONS = [
  "LOGIN", "LOGIN_FAILED", "LOGOUT", "CREATE", "UPDATE", "DELETE",
  "APPROVE", "REQUEST_REVISION", "REJECT", "CANCEL", "ATTACH", "DETACH",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_ENTITIES = [
  "BOOKING", "UNIT", "LOCATION", "ONLINE_CHANNEL", "HOLIDAY", "USER",
] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

/** Without `from` and `to`, the value is private and only the fact that it changed is kept. */
export interface AuditChange {
  field: string;
  from?: string | null;
  to?: string | null;
}

export interface AuditLogDto {
  id: number;
  createdAt: string;
  actorName: string | null;
  actorEmail: string | null;
  action: AuditAction;
  entityType: AuditEntity;
  label: string;
  changes: AuditChange[];
  ip: string | null;
}

export interface AuditPage {
  rows: AuditLogDto[];
  total: number;
}

export type ErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION"
  | "CONFLICT" | "INVALID_STATE" | "RATE_LIMITED" | "INTERNAL";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string; fieldErrors?: Record<string, string> };
