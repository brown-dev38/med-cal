import { addAttachment } from "@/lib/attachments";
import { getActor } from "@/lib/auth";
import { requireStaff } from "@/lib/bookings";
import { AppError } from "@/lib/errors";
import { isSameOrigin } from "@/lib/request-headers";
import { runRoute } from "@/lib/respond";
import { idSchema } from "@/lib/schemas";
import { MAX_FILE_SIZE } from "@/lib/upload-limits";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    if (!isSameOrigin(request.headers))
      throw new AppError("FORBIDDEN", "ไม่อนุญาตคำขอจากเว็บไซต์อื่น");
    const actor = await getActor();
    requireStaff(actor); // before buffering the body
    const { id } = await ctx.params;
    const length = Number(request.headers.get("content-length"));
    if (!length || length > MAX_FILE_SIZE + 64 * 1024)
      throw new AppError("VALIDATION", "ไฟล์มีขนาดเกิน 10 MB");
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new AppError("VALIDATION", "ไม่พบไฟล์ที่แนบ");
    return addAttachment(actor, idSchema.parse(id), file);
  });
}
