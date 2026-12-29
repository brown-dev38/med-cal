import type { NextRequest } from "next/server";
import { getAuditLog } from "@/lib/audit-log";
import { getActor } from "@/lib/auth";
import { runRoute } from "@/lib/respond";
import { auditQuerySchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  return runRoute(async () => {
    const query = auditQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return getAuditLog(await getActor(), query);
  });
}
