/**
 * Bookings controller — reservation creation, lookup and cancellation.
 *
 * Security model (never trust the frontend):
 *   - `userId`, `name`, `email` are taken from `req.user` (re-read from
 *     MongoDB by requireAuth after verifying the HTTPOnly JWT)
 *   - price & security deposit are read from the live studio document
 *   - `status` is always written by the server: new bookings start "Pending";
 *     only the owner can cancel, and ONLY while status is "Pending"
 *   - listing is always scoped to the caller's own account
 */
import { ObjectId } from "mongodb";
import { ApiError } from "../middleware/error.js";
import { collections } from "../config/db.js";
import { parsePagination, DATE_RE, TIME_RE } from "../middleware/validate.js";
import { createBookingInvoicePdf } from "../utils/booking-invoice-pdf.js";

const ACTIVE_STATUSES = ["Pending", "pending", "Confirmed", "confirmed"];
const PENDING_STATUSES = ["Pending", "pending"];
const PHONE_RE = /^[+\d][\d\s\-()]{5,24}$/;

function parseId(id) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid booking id.");
  return new ObjectId(id);
}

function normalizeStatus(raw) {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "pending") return "Pending";
  if (value === "confirmed") return "Confirmed";
  if (value === "completed") return "Completed";
  if (value === "cancelled" || value === "canceled") return "Cancelled";
  return "Pending";
}

function isBookingOwner(booking, user) {
  if (!booking || !user) return false;
  if (booking.userId && String(booking.userId) === String(user.id)) return true;
  if (booking.email && booking.email === user.email) return true;
  return false;
}

function ownerQuery(user) {
  const matches = [];
  if (user.id) matches.push({ userId: user.id });
  if (user.email) matches.push({ email: user.email });
  return matches.length === 1 ? matches[0] : { $or: matches };
}

function formatHour(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function serializeBooking(doc) {
  const publicBooking = { ...doc };
  delete publicBooking.reservedHours;
  return {
    ...publicBooking,
    status: normalizeStatus(doc.status),
  };
}

/**
 * POST /api/bookings  (requireAuth)
 * Body: studioId, date, startTime, endTime (or legacy hours),
 *       guests?, purpose?, contactPhone?, notes?
 * Identity, pricing, and status ("Pending") are strictly set server-side.
 */
export async function createBooking(req, res) {
  const { studios, bookings } = collections();
  const {
    studioId,
    date,
    startTime,
    endTime,
    hours: legacyHours,
    guests,
    purpose,
    contactPhone,
    notes,
  } = req.body || {};

  // ---- core date/time validation (400) ---------------------------------
  if (!studioId || typeof studioId !== "string") {
    throw new ApiError(400, "studioId is required.");
  }
  if (!date || !DATE_RE.test(String(date))) {
    throw new ApiError(400, "Booking date is required (YYYY-MM-DD).");
  }
  if (!startTime || !TIME_RE.test(String(startTime))) {
    throw new ApiError(400, "Start time is required (HH:00, whole hour).");
  }

  const startHour = parseInt(String(startTime).slice(0, 2), 10);
  if (Number.isNaN(startHour) || startHour < 0 || startHour > 23) {
    throw new ApiError(400, "Invalid start time.");
  }

  let endHour;
  let hours;

  if (endTime !== undefined && endTime !== null && String(endTime).trim() !== "") {
    const endStr = String(endTime).trim();
    if (!TIME_RE.test(endStr)) {
      throw new ApiError(400, "End time must use HH:00 format.");
    }
    endHour = parseInt(endStr.slice(0, 2), 10);
    if (Number.isNaN(endHour) || endHour <= startHour || endHour > 24) {
      throw new ApiError(400, "End time must be later than start time.");
    }
    hours = endHour - startHour;
  } else if (legacyHours !== undefined) {
    if (!Number.isInteger(legacyHours) || legacyHours < 1 || legacyHours > 12) {
      throw new ApiError(400, "hours must be an integer between 1 and 12.");
    }
    hours = legacyHours;
    endHour = startHour + hours;
  } else {
    throw new ApiError(400, "End time is required.");
  }

  if (hours < 1 || hours > 12) {
    throw new ApiError(400, "Booking duration must be between 1 and 12 hours.");
  }

  // ---- studio existence & operating hours (404 / 422) ------------------
  const studio = await studios.findOne({ id: studioId });
  if (!studio) throw new ApiError(404, "Studio not found.");

  const close = studio.closeHour; // 24 = around the clock
  if (startHour < studio.openHour || endHour > close) {
    throw new ApiError(
      422,
      `Studio is open ${formatHour(studio.openHour)}–${formatHour(close)} — that range does not fit.`,
    );
  }

  // ---- additional booking details --------------------------------------
  const guestCount =
    guests === undefined || guests === null || guests === ""
      ? 1
      : Number(guests);
  const capacityLimit =
    typeof studio.maxCapacity === "number" && studio.maxCapacity > 0
      ? studio.maxCapacity
      : 100;
  if (!Number.isInteger(guestCount) || guestCount < 1) {
    throw new ApiError(400, "Guest count must be a whole number of at least 1.");
  }
  if (guestCount > capacityLimit) {
    throw new ApiError(
      400,
      `This studio accommodates up to ${capacityLimit} guests.`,
    );
  }

  const normalizedPurpose =
    typeof purpose === "string" ? purpose.trim().slice(0, 120) : "";
  if (purpose !== undefined && normalizedPurpose.length < 2) {
    throw new ApiError(400, "Please describe the purpose of your booking.");
  }

  const normalizedPhone =
    typeof contactPhone === "string" ? contactPhone.trim() : "";
  if (contactPhone !== undefined && normalizedPhone !== "" && !PHONE_RE.test(normalizedPhone)) {
    throw new ApiError(400, "Please enter a valid contact phone number.");
  }

  const normalizedNotes =
    typeof notes === "string" ? notes.trim().slice(0, 500) : "";

  // ---- overlap check against Pending & Confirmed bookings (409) --------
  const dayBookings = await bookings
    .find({
      studioId: studio.id,
      date: String(date),
      status: { $in: ACTIVE_STATUSES },
    })
    .toArray();

  const taken = new Set();
  for (const b of dayBookings) {
    const s = parseInt(String(b.startTime).slice(0, 2), 10);
    if (Number.isNaN(s)) continue;
    const dur =
      Number.isInteger(b.hours) && b.hours > 0
        ? b.hours
        : b.endTime
          ? Math.max(1, parseInt(String(b.endTime).slice(0, 2), 10) - s)
          : 1;
    for (let h = 0; h < dur; h++) taken.add(s + h);
  }

  for (let h = 0; h < hours; h++) {
    const hour = startHour + h;
    if (taken.has(hour)) {
      throw new ApiError(
        409,
        `${formatHour(hour)} is already reserved. Pick another time range.`,
      );
    }
  }

  // The unique multikey index on (studioId, date, reservedHours) is the
  // concurrency guard across workers. The query above supplies a clear error;
  // this atomic insert closes the race between checking and writing.
  const bookingId = new ObjectId();
  const requestedHours = Array.from({ length: hours }, (_, index) => startHour + index);

  // ---- persist: identity, pricing, and Pending status from server ------
  const now = new Date();
  const securityDeposit =
    typeof studio.securityDeposit === "number" ? studio.securityDeposit : 0;
  const booking = {
    studioId: studio.id,
    studioName: studio.name,
    studioLocation: studio.location || "",
    studioImageUrl: studio.imageUrl || "",
    date: String(date),
    startTime: formatHour(startHour),
    endTime: formatHour(endHour),
    hours,
    guests: guestCount,
    purpose: normalizedPurpose,
    contactPhone: normalizedPhone,
    notes: normalizedNotes,
    userId: req.user.id,
    name: req.user.name,
    email: req.user.email,
    pricePerHour: studio.pricePerHour,
    securityDeposit,
    totalPrice: studio.pricePerHour * hours,
    reservedHours: requestedHours,
    status: "Pending",
    createdAt: now,
    updatedAt: now,
  };

  let result;
  try {
    result = await bookings.insertOne({ _id: bookingId, ...booking });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, "That time was just booked. Please choose another slot.");
    }
    throw error;
  }
  res.status(201).json({
    success: true,
    message: "Booking request submitted with status: Pending.",
    booking: serializeBooking({ ...booking, _id: result.insertedId }),
  });
}

/**
 * GET /api/bookings?page=1&limit=50  (requireAuth)
 * Always scoped to the caller's own account.
 */
export async function listBookings(req, res) {
  const { bookings } = collections();
  const filter = ownerQuery(req.user);
  const { page, limit, skip } = parsePagination(req.query, 50);

  const [items, total] = await Promise.all([
    bookings
      .find(filter)
      .sort({ createdAt: -1, date: -1, startTime: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    bookings.countDocuments(filter),
  ]);

  res.json({
    success: true,
    bookings: items.map(serializeBooking),
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
  });
}

/**
 * GET /api/bookings/:id  (requireAuth, owner only)
 */
export async function getBooking(req, res) {
  const { bookings } = collections();
  const booking = await bookings.findOne({ _id: parseId(req.params.id) });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (!isBookingOwner(booking, req.user)) {
    throw new ApiError(403, "You are not authorized to view this booking.");
  }
  res.json({ success: true, booking: serializeBooking(booking) });
}

/** GET /api/bookings/:id/invoice — owner-only PDF receipt for confirmed bookings. */
export async function downloadBookingInvoice(req, res) {
  const { bookings, studios } = collections();
  const booking = await bookings.findOne({ _id: parseId(req.params.id) });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (!isBookingOwner(booking, req.user)) {
    throw new ApiError(403, "You are not authorized to download this receipt.");
  }
  if (normalizeStatus(booking.status) !== "Confirmed") {
    throw new ApiError(409, "A receipt is available after this booking is confirmed.");
  }

  const studio = await studios.findOne({ id: booking.studioId });
  const pdf = createBookingInvoicePdf({
    booking,
    studio,
    hostName: studio?.hostName,
    hostEmail: studio?.hostEmail,
  });
  const filename = `studiospace-receipt-${String(booking._id).slice(-12)}.pdf`;
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Content-Length": String(pdf.length),
    "Cache-Control": "private, no-store",
  });
  res.status(200).send(pdf);
}

/**
 * PATCH /api/bookings/:id/cancel  (requireAuth, owner only, Pending only)
 * Only bookings with status "Pending" can be cancelled.
 */
export async function cancelBooking(req, res) {
  const { bookings } = collections();
  const _id = parseId(req.params.id);

  const booking = await bookings.findOne({ _id });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (!isBookingOwner(booking, req.user)) {
    throw new ApiError(403, "You are not authorized to cancel this booking.");
  }

  const currentStatus = normalizeStatus(booking.status);
  if (currentStatus !== "Pending") {
    throw new ApiError(
      409,
      `Only pending bookings can be cancelled. This booking is ${currentStatus}.`,
    );
  }

  const now = new Date();
  const updated = await bookings.findOneAndUpdate(
    {
      _id,
      ...ownerQuery(req.user),
      status: { $in: PENDING_STATUSES },
    },
    {
      $set: {
        status: "Cancelled",
        cancelledAt: now,
        updatedAt: now,
      },
      $unset: { reservedHours: "" },
    },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(
      409,
      "Only pending bookings can be cancelled. Refresh and try again.",
    );
  }

  res.json({
    success: true,
    message: "Booking cancelled.",
    booking: serializeBooking(updated),
  });
}
