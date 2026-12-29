/**
 * The address the nearest proxy (IIS) saw. It appends that to whatever the browser sent, so only
 * the last entry can be trusted. IIS also adds the port: `1.2.3.4:5678` or `[::1]:5678`.
 */
export function proxiedIp(forwardedFor: string | null): string | null {
  const last = forwardedFor?.split(",").at(-1)?.trim();
  if (!last) return null;
  return /^\[(.+)\](?::\d+)?$/.exec(last)?.[1] ?? /^([\d.]+):\d+$/.exec(last)?.[1] ?? last;
}

/** False when another website sent the request. Server Actions check this themselves; routes do not. */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin) return headers.get("sec-fetch-site") !== "cross-site";
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  return URL.canParse(origin) && new URL(origin).host === host;
}
