import { getActor } from "@/lib/auth";
import { getBookingDetail } from "@/lib/bookings";
import { runRoute } from "@/lib/respond";
import { idSchema } from "@/lib/schemas";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const { id } = await ctx.params;
    return getBookingDetail(await getActor(), idSchema.parse(id));
  });
}
