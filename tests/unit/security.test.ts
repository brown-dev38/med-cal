import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { startAttempt } from "@/lib/login-limiter";
import { isSameOrigin, proxiedIp } from "@/lib/request-headers";

describe("login limiter", () => {
  let n = 0;
  const client = () => `10.0.0.${++n}`;

  it("blocks the sixth try, even when none has finished yet", () => {
    const ip = client();
    const tries = Array.from({ length: 6 }, () => startAttempt(ip, "a@x", 0));
    expect(tries.map(Boolean)).toEqual([true, true, true, true, true, false]);
  });
  it("does not lock the account for people elsewhere", () => {
    const ip = client();
    for (let i = 0; i < 6; i++) startAttempt(ip, "b@x", 0);
    expect(startAttempt(client(), "b@x", 0)).not.toBeNull();
  });
  it("forgets failures after a success and after ten minutes", () => {
    const ip = client();
    for (let i = 0; i < 4; i++) startAttempt(ip, "c@x", 0);
    startAttempt(ip, "c@x", 0)!();
    for (let i = 0; i < 5; i++) expect(startAttempt(ip, "c@x", 0)).not.toBeNull();
    expect(startAttempt(ip, "c@x", 599_999)).toBeNull();
    expect(startAttempt(ip, "c@x", 600_000)).not.toBeNull();
  });
  it("stops one address guessing across many accounts, but not many people signing in", () => {
    const office = client();
    for (let i = 0; i < 200; i++) startAttempt(office, `staff${i}@x`, 0)!();
    for (let i = 0; i < 50; i++) expect(startAttempt(office, `guess${i}@x`, 0)).not.toBeNull();
    expect(startAttempt(office, "another@x", 0)).toBeNull();
  });
});

describe("request headers", () => {
  it.each([
    [null, null],
    ["", null],
    ["10.1.2.3", "10.1.2.3"],
    ["10.1.2.3:50123", "10.1.2.3"],
    ["6.6.6.6, 10.1.2.3:50123", "10.1.2.3"], // the first entry was typed by the visitor
    ["[2001:db8::1]:50123", "2001:db8::1"],
    ["2001:db8::1", "2001:db8::1"],
    ["::ffff:127.0.0.1", "::ffff:127.0.0.1"],
  ])("reads the client address from %s", (header, ip) => expect(proxiedIp(header)).toBe(ip));

  it.each([
    [{ origin: "https://cal.example", host: "cal.example" }, true],
    [{ origin: "https://cal.example", host: "127.0.0.1:3000", "x-forwarded-host": "cal.example" }, true],
    [{ origin: "https://other.example", host: "cal.example" }, false],
    [{ origin: "https://cal.example.evil.test", host: "cal.example" }, false],
    [{ origin: "null", host: "cal.example" }, false],
    [{ host: "cal.example", "sec-fetch-site": "cross-site" }, false],
    [{ host: "cal.example" }, true],
  ])("same origin: %o -> %s", (headers, want) =>
    expect(isSameOrigin(new Headers(headers as Record<string, string>))).toBe(want));
});

it("sends the security headers on every page and hides the framework", async () => {
  const [rule] = await nextConfig.headers!();
  const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
  expect(rule.source).toBe("/:path*");
  expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  expect(headers["Content-Security-Policy"]).not.toContain("unsafe-eval");
  expect(headers).toMatchObject({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" });
  expect(headers["Strict-Transport-Security"]).toBeTruthy();
  expect(nextConfig.poweredByHeader).toBe(false);
});
