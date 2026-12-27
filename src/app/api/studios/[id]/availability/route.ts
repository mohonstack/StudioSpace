import { getAvailability } from "@/lib/data";

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/studios/[id]/availability">
) {
  const { id } = await ctx.params;
  const date = new URL(request.url).searchParams.get("date");

  if (!date) {
    return Response.json({ error: "Missing ?date=YYYY-MM-DD" }, { status: 400 });
  }

  const slots = getAvailability(id, date);
  if (!slots) {
    return Response.json({ error: "Studio not found or invalid date" }, { status: 404 });
  }
  return Response.json({ date, slots });
}
