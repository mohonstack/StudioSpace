import { createBooking, getBookingsByEmail, type BookingInput } from "@/lib/data";

export async function GET(request: Request) {
  const email = new URL(request.url).searchParams.get("email");
  if (!email) {
    return Response.json({ error: "Missing ?email=" }, { status: 400 });
  }
  return Response.json({ bookings: getBookingsByEmail(email) });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = createBooking(body as BookingInput);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 422 });
  }
  return Response.json({ booking: result.booking }, { status: 201 });
}
