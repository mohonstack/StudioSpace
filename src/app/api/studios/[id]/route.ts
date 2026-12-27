import { getStudio } from "@/lib/data";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/studios/[id]">
) {
  const { id } = await ctx.params;
  const studio = getStudio(id);
  if (!studio) {
    return Response.json({ error: "Studio not found" }, { status: 404 });
  }
  return Response.json({ studio });
}
