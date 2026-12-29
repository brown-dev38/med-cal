import { expect, it } from "vitest";
import { diffValues } from "@/lib/audit-diff";

it("lists only what changed", () => {
  expect(diffValues({ a: "1", b: "x", c: null }, { a: "1", b: "y", c: null })).toEqual([
    { field: "b", from: "x", to: "y" },
  ]);
  expect(diffValues(null, { a: "1", b: null })).toEqual([{ field: "a", from: null, to: "1" }]);
  expect(diffValues({ a: "1" }, null)).toEqual([{ field: "a", from: "1", to: null }]);
});
it("never keeps passwords or meeting links, and shortens long text", () => {
  const changes = diffValues({ meetingUrl: "https://a" }, { meetingUrl: "https://b", password: "changed" });
  expect(changes).toEqual([{ field: "meetingUrl" }, { field: "password" }]);
  expect(diffValues(null, { a: "ก".repeat(900) })[0].to).toHaveLength(301);
});
