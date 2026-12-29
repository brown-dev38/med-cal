import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { fieldErrors } from "./schemas";
import type { ActionResult, ErrorCode } from "./types";

function toFailure(error: unknown): Extract<ActionResult, { ok: false }> {
  unstable_rethrow(error);
  if (error instanceof AppError)
    return { ok: false, code: error.code, message: error.message, fieldErrors: error.fieldErrors };
  if (error instanceof ZodError)
    return {
      ok: false,
      code: "VALIDATION",
      message: error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
      fieldErrors: fieldErrors(error),
    };
  console.error(error);
  return { ok: false, code: "INTERNAL", message: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง" };
}

const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 400,
  CONFLICT: 409,
  INVALID_STATE: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

/** Server Actions: always resolve, so the client can show a toast. */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return toFailure(error);
  }
}

/** Route Handlers: JSON on success, `{ message, code }` with a status on failure. */
export async function runRoute(fn: () => Promise<unknown>): Promise<Response> {
  try {
    const result = await fn();
    return result instanceof Response
      ? result
      : Response.json(result ?? null, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const failure = toFailure(error);
    return Response.json(failure, {
      status: HTTP_STATUS[failure.code],
      headers: { "Cache-Control": "no-store" },
    });
  }
}
