import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "./bookings";
import { db } from "./db";
import type { AuditQuery } from "./schemas";
import type { Actor, AuditAction, AuditChange, AuditEntity, AuditPage } from "./types";

export const AUDIT_PAGE_SIZE = 50;

export async function getAuditLog(actor: Actor, q: AuditQuery): Promise<AuditPage> {
  requireAdmin(actor);
  const where: Prisma.AuditLogWhereInput = {
    createdAt: { gte: q.start, lt: q.end },
    action: q.action,
    entityType: q.entityType,
    ...(q.search
      ? {
          OR: [
            { label: { contains: q.search } },
            { actorName: { contains: q.search } },
            { actorEmail: { contains: q.search } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (q.page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    }),
    db.auditLog.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      actorName: r.actorName,
      actorEmail: r.actorEmail,
      action: r.action as AuditAction,
      entityType: r.entityType as AuditEntity,
      label: r.label,
      changes: (r.changes ?? []) as unknown as AuditChange[],
      ip: r.ip,
    })),
  };
}
