import "server-only";
import { headers } from "next/headers";

/** The caller's IP as reported by the proxy in front of the app; null without one. */
export async function requestIp(): Promise<string | null> {
  try {
    return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || null;
  } catch {
    return null; // called outside a request, e.g. by a test
  }
}
