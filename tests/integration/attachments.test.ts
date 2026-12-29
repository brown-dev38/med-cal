import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { addAttachment, deleteAttachment, readAttachment } from "@/lib/attachments";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/types";
import { MAX_FILES } from "@/lib/upload-limits";

const guest: Actor = { id: null, role: "VIEWER", unitIds: [] };
let owner: Actor, colleague: Actor, viewer: Actor, bookingId: number, folder: string;

const pdf = (name = "กำหนดการ.pdf", body = "%PDF-1.7 test") =>
  new File([body], name, { type: "application/pdf" });
const stored = () => readdir(path.join(folder, "storage", "uploads")).catch(() => []);

beforeAll(async () => {
  // Uploads go below the working directory, so point that away from the real ones.
  folder = await mkdtemp(path.join(tmpdir(), "med-cal-"));
  vi.spyOn(process, "cwd").mockReturnValue(folder);
});
afterAll(async () => {
  vi.restoreAllMocks();
  await rm(folder, { recursive: true });
  await db.$disconnect();
});
beforeEach(async () => {
  await rm(path.join(folder, "storage"), { recursive: true, force: true });
  const stamp = `${Date.now()}${Math.random()}`.slice(0, 28);
  const unit = await db.activityUnit.create({ data: { code: stamp, name: "งาน", colorHex: "#2563eb" } });
  const room = await db.location.create({ data: { name: stamp } });
  const user = async (code: "OFFICER" | "VIEWER", name: string): Promise<Actor & { id: number }> => {
    const role = await db.role.upsert({ where: { code }, create: { code, name: code }, update: {} });
    const { id } = await db.user.create({
      data: { email: `${name}${stamp}@test.local`, fullName: name, passwordHash: "x", roleId: role.id },
    });
    return { id, role: code, unitIds: code === "OFFICER" ? [unit.id] : [] };
  };
  const me = await user("OFFICER", "owner");
  [owner, colleague, viewer] = [me, await user("OFFICER", "colleague"), await user("VIEWER", "viewer")];
  bookingId = (
    await db.activityBooking.create({
      data: {
        title: "ประชุม", activityUnitId: unit.id, locationId: room.id, createdById: me.id,
        startAt: new Date("2026-12-24T02:00:00Z"), endAt: new Date("2026-12-24T03:00:00Z"),
      },
    })
  ).id;
});

it("stores a PDF under a random name and returns it with the original one", async () => {
  const { id } = await addAttachment(owner, bookingId, pdf("../../evil.pdf"));
  expect(await stored()).toEqual([expect.stringMatching(/^[0-9a-f-]{36}\.pdf$/)]);
  const file = await readAttachment(owner, id);
  expect(file.bytes.toString()).toBe("%PDF-1.7 test");
  expect(file.fileName).toBe("../../evil.pdf");
  await deleteAttachment(owner, id);
  expect(await stored()).toEqual([]);
});
it("refuses files that are not PDFs, whatever they claim to be", async () => {
  const html = "<script>alert(1)</script>";
  await expect(addAttachment(owner, bookingId, pdf("a.pdf", html))).rejects.toMatchObject({ code: "VALIDATION" });
  const typed = new File(["%PDF-1.7"], "a.pdf", { type: "text/html" });
  await expect(addAttachment(owner, bookingId, typed)).rejects.toMatchObject({ code: "VALIDATION" });
  expect(await stored()).toEqual([]);
});
it("lets only the owner change files, and hides them from people who may not see the booking", async () => {
  await expect(addAttachment(guest, bookingId, pdf())).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  for (const actor of [colleague, viewer])
    await expect(addAttachment(actor, bookingId, pdf())).rejects.toMatchObject({ code: expect.stringMatching(/FORBIDDEN|NOT_FOUND/) });
  const { id } = await addAttachment(owner, bookingId, pdf());
  await expect(readAttachment(guest, id)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  await expect(readAttachment(viewer, id)).rejects.toMatchObject({ code: "NOT_FOUND" }); // not approved yet
  await expect(deleteAttachment(colleague, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});
it("keeps to the limit when files arrive together, without leaving stray files", async () => {
  const results = await Promise.allSettled(
    Array.from({ length: MAX_FILES + 3 }, (_, i) => addAttachment(owner, bookingId, pdf(`${i}.pdf`))),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(MAX_FILES);
  expect(await stored()).toHaveLength(MAX_FILES);
});
