import { getStudios } from "@/lib/data";

export function GET() {
  return Response.json({ studios: getStudios() });
}
