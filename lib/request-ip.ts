import "server-only";
import { headers } from "next/headers";
import { proxiedIp } from "./request-headers";

/** The caller's IP as reported by the proxy in front of the app; null without one. */
export async function requestIp(): Promise<string | null> {
  try {
    return proxiedIp((await headers()).get("x-forwarded-for"));
  } catch {
    return null; // called outside a request, e.g. by a test
  }
}
