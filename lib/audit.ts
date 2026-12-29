import "server-only";
import type { Tx } from "./db";
import { requestIp } from "./request-ip";
import type { AuditAction, AuditChange, AuditEntity } from "./types";

interface Entry {
  action: AuditAction;
  entityType: AuditEntity;
  entityId?: number;
  /** Name of the record at that moment. */
  label: string;
  changes?: AuditChange[];
}

/** Pass the transaction that makes the change, so neither is saved without the other. */
export async function writeAudit(tx: Tx, actorId: number | null, entry: Entry) {
  const { changes, label, ...rest } = entry;
  if (entry.action === "UPDATE" && !changes?.length) return; // saved without changing anything
  const actor =
    actorId === null
      ? null
      : await tx.user.findUnique({ where: { id: actorId }, select: { fullName: true, email: true } });
  await tx.auditLog.create({
    data: {
      ...rest,
      label: label.slice(0, 255),
      actorId,
      actorName: actor?.fullName,
      actorEmail: actor?.email,
      ip: (await requestIp())?.slice(0, 45),
      ...(changes?.length ? { changes: changes.map((c) => ({ ...c })) } : {}),
    },
  });
}
