/**
 * Studios controller — public catalog + per-day availability.
 *
 * Reuses the availability rules from the working frontend (src/lib/data.ts):
 *   - hourly slots from openHour to closeHour
 *   - a slot is taken when a CONFIRMED booking covers that hour
 *   - `closeHour: 24` means the studio runs 00:00–24:00 (last start 23:00)
 */
import { ApiError } from "../middleware/error.js";
import { collections } from "../config/db.js";
import { parsePagination, DATE_RE } from "../middleware/validate.js";

const SORTS = {
  rating: { rating: -1, reviews: -1 },
  "price-asc": { pricePerHour: 1 },
  "price-desc": { pricePerHour: -1 },
  reviews: { reviews: -1 },
};

/**
 * GET /api/studios?type=Recording&q=ssl&sort=rating&page=1&limit=12
 * Public catalog: filter by type, free-text search (name/location/amenities),
 * sort and paginate. Every studio is returned as-is (no private fields).
 */
export async function listStudios(req, res) {
  const { type, q, sort = "rating" } = req.query;
  const { studios } = collections();

  const filter = {};
  if (type && String(type).trim()) {
    // Case-insensitive exact type match ("recording" === "Recording").
    filter.type = { $regex: `^${escapeRegex(String(type).trim())}$`, $options: "i" };
  }
  if (q && String(q).trim()) {
    const rx = { $regex: escapeRegex(String(q).trim()), $options: "i" };
    filter.$or = [{ name: rx }, { location: rx }, { amenities: rx }];
  }

  const { page, limit, skip } = parsePagination(req.query, 12);
  const sortSpec = SORTS[sort] || SORTS.rating;

  const [items, total] = await Promise.all([
    studios.find(filter).sort(sortSpec).skip(skip).limit(limit).toArray(),
    studios.countDocuments(filter),
  ]);

  res.json({
    success: true,
    studios: items,
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
  });
}

/**
 * GET /api/studios/:id — one studio by its public slug ("echo-chamber").
 * 404 keeps the frontend's notFound() flow honest.
 */
export async function getStudio(req, res) {
  const { studios } = collections();
  const studio = await studios.findOne({ id: req.params.id });
  if (!studio) throw new ApiError(404, "Studio not found.");
  res.json({ success: true, studio });
}

/**
 * GET /api/studios/:id/availability?date=YYYY-MM-DD
 * Hourly slots for that day with `available` flags (see file header).
 */
export async function getAvailability(req, res) {
  const { studios, bookings } = collections();
  const { date } = req.query;

  if (!date || !DATE_RE.test(String(date))) {
    throw new ApiError(400, "date query param is required (YYYY-MM-DD).");
  }

  const studio = await studios.findOne({ id: req.params.id });
  if (!studio) throw new ApiError(404, "Studio not found.");

  // Hours already taken by confirmed bookings on that date.
  const taken = new Set();
  const dayBookings = await bookings
    .find({ studioId: studio.id, date: String(date), status: "confirmed" })
    .toArray();
  for (const b of dayBookings) {
    const start = parseInt(String(b.startTime).slice(0, 2), 10);
    if (Number.isNaN(start)) continue;
    for (let h = 0; h < b.hours; h++) taken.add(start + h);
  }

  const open = studio.openHour;
  const close = studio.closeHour; // 24 = around the clock
  const lastStart = close === 24 ? 23 : close - 1;

  const slots = [];
  for (let h = open; h <= lastStart; h++) {
    slots.push({
      time: `${String(h).padStart(2, "0")}:00`,
      available: !taken.has(h),
    });
  }

  res.json({ success: true, date, slots });
}

/** Escapes regex metacharacters so user input can't alter the query shape. */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
