import { readAttachment } from "@/lib/attachments";
import { getActor } from "@/lib/auth";
import { runRoute } from "@/lib/respond";
import { idSchema } from "@/lib/schemas";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const { id } = await ctx.params;
    const { bytes, fileName } = await readAttachment(await getActor(), idSchema.parse(id));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  });
}
