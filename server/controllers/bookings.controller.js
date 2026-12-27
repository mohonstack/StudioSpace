/**
 * Bookings controller — reservation creation, lookup and cancellation.
 *
 * Security model (never trust the frontend):
 *   - `name` / `email` are taken from `req.user` (re-read from MongoDB by
 *     requireAuth after verifying the HTTPOnly JWT) — request bodies that
 *     try to book as someone else are silently ignored, never honoured
 *   - price is read from the live studio document, never the body
 *   - `status` is written by the server: new bookings always start
 *     `confirmed`; only the owner (matched against the JWT identity) can
 *     cancel
 *   - listing is always scoped to the caller's own email
 *
 * Data rules (ported from the working frontend, src/lib/data.ts):
 *   - duration: integer 1–12 hours
 *   - start time: whole hour ("14:00")
 *   - the whole range must fit inside the studio's open/close hours
 *   - every requested hour must be free — overlap is rejected with 409
 *     naming the first taken slot
 */
import { ObjectId } from "mongodb";
import { ApiError } from "../middleware/error.js";
import { collections } from "../config/db.js";
import { parsePagination, DATE_RE, TIME_RE } from "../middleware/validate.js";

function parseId(id) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid booking id.");
  return new ObjectId(id);
}

/**
 * POST /api/bookings  (requireAuth)
 * Body: studioId, date, startTime, hours — identity is NEVER in the body.
 * Returns 201 with the created booking.
 */
export async function createBooking(req, res) {
  const { studios, bookings } = collections();
  const { studioId, date, startTime, hours } = req.body || {};

  // ---- field validation (400) ------------------------------------------
  if (!studioId || typeof studioId !== "string") {
    throw new ApiError(400, "studioId is required.");
  }
  if (!date || !DATE_RE.test(String(date))) {
    throw new ApiError(400, "date is required (YYYY-MM-DD).");
  }
  if (!startTime || !TIME_RE.test(String(startTime))) {
    throw new ApiError(400, "startTime is required (HH:00, whole hour).");
  }
  if (!Number.isInteger(hours) || hours < 1 || hours > 12) {
    throw new ApiError(400, "hours must be an integer between 1 and 12.");
  }

  // ---- studio rules (404 / 422) ----------------------------------------
  const studio = await studios.findOne({ id: studioId });
  if (!studio) throw new ApiError(404, "Studio not found.");

  const startHour = parseInt(String(startTime).slice(0, 2), 10);
  const endHour = startHour + hours;
  const close = studio.closeHour; // 24 = around the clock
  if (startHour < studio.openHour || endHour > close) {
    throw new ApiError(
      422,
      `Studio is open ${studio.openHour}:00–${close}:00 — that range does not fit.`,
    );
  }

  // ---- overlap check (409) ---------------------------------------------
  const dayBookings = await bookings
    .find({ studioId, date: String(date), status: "confirmed" })
    .toArray();
  const taken = new Set();
  for (const b of dayBookings) {
    const s = parseInt(String(b.startTime).slice(0, 2), 10);
    if (Number.isNaN(s)) continue;
    for (let h = 0; h < b.hours; h++) taken.add(s + h);
  }
  for (let h = 0; h < hours; h++) {
    const hour = startHour + h;
    if (taken.has(hour)) {
      const time = `${String(hour).padStart(2, "0")}:00`;
      throw new ApiError(409, `${time} is already booked. Pick another slot.`);
    }
  }

  // ---- persist: identity from the session, never the body ----------------
  const now = new Date();
  const booking = {
    studioId: studio.id,           // public slug, matches the frontend
    studioName: studio.name,       // snapshot for cheap list rendering
    date: String(date),
    startTime: String(startTime),
    hours,
    name: req.user.name,           // ← from MongoDB via requireAuth
    email: req.user.email,         // ← from MongoDB via requireAuth
    pricePerHour: studio.pricePerHour, // snapshot at booking time
    status: "confirmed",
    createdAt: now,
    updatedAt: now,
  };

  const result = await bookings.insertOne(booking);
  res.status(201).json({
    success: true,
    message: "Booking confirmed.",
    booking: { ...booking, _id: result.insertedId },
  });
}

/**
 * GET /api/bookings?page=1&limit=20  (requireAuth)
 * Always scoped to the caller's own email — no query param can widen it.
 */
export async function listBookings(req, res) {
  const { bookings } = collections();
  const filter = { email: req.user.email };
  const { page, limit, skip } = parsePagination(req.query, 20);

  const [items, total] = await Promise.all([
    bookings
      .find(filter)
      .sort({ date: 1, startTime: 1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    bookings.countDocuments(filter),
  ]);

  res.json({
    success: true,
    bookings: items,
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
  });
}

/**
 * GET /api/bookings/:id  (requireAuth)
 * Owner only — the JWT identity decides, not anything in the request.
 */
export async function getBooking(req, res) {
  const { bookings } = collections();
  const booking = await bookings.findOne({ _id: parseId(req.params.id) });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.email !== req.user.email) throw new ApiError(403, "Not your booking.");
  res.json({ success: true, booking });
}

/**
 * PATCH /api/bookings/:id/cancel  (requireAuth)
 * No body at all: ownership comes from the verified JWT identity, and only
 * confirmed bookings can be cancelled.
 */
export async function cancelBooking(req, res) {
  const { bookings } = collections();
  const _id = parseId(req.params.id);

  const booking = await bookings.findOne({ _id });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.email !== req.user.email) throw new ApiError(403, "Not your booking.");
  if (booking.status !== "confirmed") {
    throw new ApiError(409, `This booking is already ${booking.status}.`);
  }

  // Conditional update: two concurrent cancels can't both "succeed".
  const updated = await bookings.findOneAndUpdate(
    { _id, email: req.user.email, status: "confirmed" },
    { $set: { status: "cancelled", updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(409, "Booking was already cancelled.");

  res.json({ success: true, message: "Booking cancelled.", booking: updated });
}
