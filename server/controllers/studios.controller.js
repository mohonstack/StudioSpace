/**
 * Studios controller — public catalog, availability, and owner CRUD.
 *
 * Security model (never trust the frontend):
 *   - create/update/delete and /mine require a verified HTTPOnly JWT
 *     (requireAuth re-reads req.user from MongoDB on every request)
 *   - hostName, hostEmail, and ownerId are ALWAYS written from req.user,
 *     never from req.body
 *   - only the studio owner (matching ownerId or hostEmail) can update or
 *     delete a studio; seeded catalog studios without an owner cannot be
 *     modified or deleted through the API
 *   - server fields (id, _id, ownerId, hostName, hostEmail, rating, reviews,
 *     createdAt) are immutable on update
 */
import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { ApiError } from "../middleware/error.js";
import { collections } from "../config/db.js";
import { parsePagination, DATE_RE } from "../middleware/validate.js";

export const STUDIO_CATEGORIES = [
  "Recording",
  "Photo",
  "Film",
  "Podcast",
  "Dance",
  "Rehearsal",
];

const CATEGORY_VISUALS = {
  Recording: {
    gradient: "from-violet-600 via-fuchsia-500 to-pink-500",
    emoji: "🎙️",
  },
  Photo: {
    gradient: "from-sky-500 via-cyan-400 to-teal-400",
    emoji: "📷",
  },
  Film: {
    gradient: "from-zinc-700 via-zinc-600 to-zinc-500",
    emoji: "🎬",
  },
  Podcast: {
    gradient: "from-amber-500 via-orange-500 to-red-500",
    emoji: "🎧",
  },
  Dance: {
    gradient: "from-emerald-500 via-green-500 to-lime-400",
    emoji: "💃",
  },
  Rehearsal: {
    gradient: "from-rose-500 via-red-500 to-purple-600",
    emoji: "🎸",
  },
};

const SORTS = {
  rating: { rating: -1, reviews: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  "price-asc": { pricePerHour: 1 },
  "price-desc": { pricePerHour: -1 },
  reviews: { reviews: -1 },
};

const HTTP_URL_RE = /^https?:\/\/[^\s/$.?#][^\s]*$/i;

/**
 * Finds a studio by its public slug (`id`) or MongoDB `_id`.
 */
async function findStudioByIdentifier(studios, identifier) {
  const bySlug = await studios.findOne({ id: identifier });
  if (bySlug) return bySlug;
  if (ObjectId.isValid(identifier)) {
    return studios.findOne({ _id: new ObjectId(identifier) });
  }
  return null;
}

/**
 * Strict ownership check against the database-verified req.user.
 */
function isOwner(studio, user) {
  if (!studio || !user) return false;
  if (studio.ownerId && String(studio.ownerId) === String(user.id)) return true;
  if (studio.hostEmail && studio.hostEmail === user.email) return true;
  return false;
}

function ownerFilter(studio, user) {
  const matches = [];
  if (user.id) matches.push({ ownerId: user.id });
  if (user.email) matches.push({ hostEmail: user.email });
  return { _id: studio._id, $or: matches };
}

function slugify(value) {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "studio"
  );
}

async function generateUniqueSlug(studios, title) {
  const base = slugify(title);
  const existing = await studios.findOne({ id: base }, { projection: { _id: 1 } });
  if (!existing) return base;
  for (let i = 0; i < 5; i++) {
    const suffix = crypto.randomBytes(3).toString("hex");
    const candidate = `${base}-${suffix}`;
    const taken = await studios.findOne({ id: candidate }, { projection: { _id: 1 } });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function parseNumber(raw, label, { min, max, integer = false }) {
  if (raw === undefined || raw === null || raw === "") {
    throw new ApiError(400, `${label} is required.`);
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    throw new ApiError(400, `${label} must be a valid number.`);
  }
  if (integer && !Number.isInteger(num)) {
    throw new ApiError(400, `${label} must be a whole number.`);
  }
  if (num < min || num > max) {
    throw new ApiError(400, `${label} must be between ${min} and ${max}.`);
  }
  return num;
}

function parseAmenities(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    list = raw.split(",");
  } else {
    throw new ApiError(400, "Amenities must be a list of items.");
  }

  const seen = new Set();
  const normalized = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > 60) {
      throw new ApiError(400, "Each amenity must be 60 characters or fewer.");
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
  }

  if (normalized.length === 0) {
    throw new ApiError(400, "Please add at least one amenity.");
  }
  if (normalized.length > 30) {
    throw new ApiError(400, "Please limit amenities to 30 items.");
  }
  return normalized;
}

function validateCategory(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  const match = STUDIO_CATEGORIES.find(
    (c) => c.toLowerCase() === value.toLowerCase(),
  );
  if (!match) {
    throw new ApiError(
      400,
      `Category must be one of: ${STUDIO_CATEGORIES.join(", ")}.`,
    );
  }
  return match;
}

function validateImageUrl(raw, { required }) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) {
    if (required) {
      throw new ApiError(400, "Please upload a studio image.");
    }
    return undefined;
  }
  if (value.length > 1000 || !HTTP_URL_RE.test(value)) {
    throw new ApiError(400, "Image URL must be a valid http(s) URL.");
  }
  return value;
}

function parseFullStudioPayload(body, { requireImage = true } = {}) {
  const titleRaw = body?.title ?? body?.name;
  const name = typeof titleRaw === "string" ? titleRaw.trim() : "";
  if (name.length < 3 || name.length > 100) {
    throw new ApiError(400, "Title must be between 3 and 100 characters.");
  }

  const type = validateCategory(body?.category ?? body?.type);
  const pricePerHour = parseNumber(
    body?.hourlyRate ?? body?.pricePerHour,
    "Hourly rate",
    { min: 1, max: 100000 },
  );
  const securityDeposit = parseNumber(
    body?.securityDeposit,
    "Security deposit",
    { min: 0, max: 100000 },
  );
  const maxCapacity = parseNumber(body?.maxCapacity, "Max capacity", {
    min: 1,
    max: 1000,
    integer: true,
  });

  const location = typeof body?.location === "string" ? body.location.trim() : "";
  if (location.length < 3 || location.length > 200) {
    throw new ApiError(
      400,
      "Location/address must be between 3 and 200 characters.",
    );
  }

  const imageUrl = validateImageUrl(body?.imageUrl, { required: requireImage });
  const amenities = parseAmenities(body?.amenities);

  const overviewRaw = body?.overview ?? body?.description;
  const description = typeof overviewRaw === "string" ? overviewRaw.trim() : "";
  if (description.length < 10 || description.length > 3000) {
    throw new ApiError(
      400,
      "Detailed overview must be between 10 and 3000 characters.",
    );
  }

  const openHour =
    body?.openHour === undefined || body?.openHour === null || body?.openHour === ""
      ? 8
      : parseNumber(body.openHour, "Opening hour", {
          min: 0,
          max: 23,
          integer: true,
        });
  const closeHour =
    body?.closeHour === undefined ||
    body?.closeHour === null ||
    body?.closeHour === ""
      ? 22
      : parseNumber(body.closeHour, "Closing hour", {
          min: 1,
          max: 24,
          integer: true,
        });

  if (closeHour <= openHour) {
    throw new ApiError(400, "Closing hour must be later than opening hour.");
  }

  const visuals = CATEGORY_VISUALS[type] || CATEGORY_VISUALS.Recording;
  return {
    name,
    type,
    pricePerHour,
    securityDeposit,
    maxCapacity,
    location,
    ...(imageUrl ? { imageUrl } : {}),
    amenities,
    description,
    openHour,
    closeHour,
    gradient: visuals.gradient,
    emoji: visuals.emoji,
  };
}

/**
 * GET /api/studios?type=Recording&q=ssl&sort=rating&page=1&limit=12
 * Public catalog: filter by type, free-text search (name/location/amenities),
 * sort and paginate.
 */
export async function listStudios(req, res) {
  const { type, q, sort = "rating" } = req.query;
  const { studios } = collections();

  const filter = {};
  if (type && String(type).trim()) {
    filter.type = {
      $regex: `^${escapeRegex(String(type).trim())}$`,
      $options: "i",
    };
  }
  if (q && String(q).trim()) {
    const rx = { $regex: escapeRegex(String(q).trim()), $options: "i" };
    filter.$or = [{ name: rx }, { location: rx }, { amenities: rx }];
  }

  const { page, limit, skip } = parsePagination(req.query, 50);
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
 * GET /api/studios/mine  (requireAuth)
 * Returns only studios owned by the authenticated user.
 */
export async function listMyStudios(req, res) {
  const { studios } = collections();
  const filter = {
    $or: [{ ownerId: req.user.id }, { hostEmail: req.user.email }],
  };
  const { page, limit, skip } = parsePagination(req.query, 50);

  const [items, total] = await Promise.all([
    studios
      .find(filter)
      .sort({ createdAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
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
 * POST /api/studios  (requireAuth)
 * Creates a new studio owned by the authenticated user.
 * Host name, email, and ownerId always come from req.user (MongoDB).
 */
export async function createStudio(req, res) {
  const { studios } = collections();
  const data = parseFullStudioPayload(req.body || {}, { requireImage: true });
  const id = await generateUniqueSlug(studios, data.name);
  const now = new Date();

  const studio = {
    id,
    ...data,
    hostName: req.user.name,
    hostEmail: req.user.email,
    ownerId: req.user.id,
    rating: 0,
    reviews: 0,
    createdAt: now,
    updatedAt: now,
  };

  const result = await studios.insertOne(studio);
  res.status(201).json({
    success: true,
    message: "Studio listed successfully.",
    studio: { ...studio, _id: result.insertedId },
  });
}

/**
 * GET /api/studios/:id — one studio by its public slug or MongoDB _id.
 */
export async function getStudio(req, res) {
  const { studios } = collections();
  const studio = await findStudioByIdentifier(studios, req.params.id);
  if (!studio) throw new ApiError(404, "Studio not found.");
  res.json({ success: true, studio });
}

/**
 * PATCH /api/studios/:id  &  PUT /api/studios/:id  (requireAuth, owner only)
 * Updates editable fields on an owned studio. Identity and ownership fields
 * can never be modified from the request body.
 */
export async function updateStudio(req, res) {
  const { studios } = collections();
  const existing = await findStudioByIdentifier(studios, req.params.id);
  if (!existing) throw new ApiError(404, "Studio not found.");
  if (!isOwner(existing, req.user)) {
    throw new ApiError(403, "Only the studio owner can edit this studio.");
  }

  const body = req.body || {};
  const isPut = req.method === "PUT";
  let $set = { updatedAt: new Date() };

  if (isPut) {
    const data = parseFullStudioPayload(body, {
      requireImage: !existing.imageUrl,
    });
    $set = { ...data, updatedAt: new Date() };
  } else {
    if (body.title !== undefined || body.name !== undefined) {
      const name = String(body.title ?? body.name).trim();
      if (name.length < 3 || name.length > 100) {
        throw new ApiError(400, "Title must be between 3 and 100 characters.");
      }
      $set.name = name;
    }
    if (body.category !== undefined || body.type !== undefined) {
      const type = validateCategory(body.category ?? body.type);
      const visuals = CATEGORY_VISUALS[type] || CATEGORY_VISUALS.Recording;
      $set.type = type;
      $set.gradient = visuals.gradient;
      $set.emoji = visuals.emoji;
    }
    if (body.hourlyRate !== undefined || body.pricePerHour !== undefined) {
      $set.pricePerHour = parseNumber(
        body.hourlyRate ?? body.pricePerHour,
        "Hourly rate",
        { min: 1, max: 100000 },
      );
    }
    if (body.securityDeposit !== undefined) {
      $set.securityDeposit = parseNumber(
        body.securityDeposit,
        "Security deposit",
        { min: 0, max: 100000 },
      );
    }
    if (body.maxCapacity !== undefined) {
      $set.maxCapacity = parseNumber(body.maxCapacity, "Max capacity", {
        min: 1,
        max: 1000,
        integer: true,
      });
    }
    if (body.location !== undefined) {
      const location = String(body.location).trim();
      if (location.length < 3 || location.length > 200) {
        throw new ApiError(
          400,
          "Location/address must be between 3 and 200 characters.",
        );
      }
      $set.location = location;
    }
    if (body.imageUrl !== undefined) {
      const imageUrl = validateImageUrl(body.imageUrl, {
        required: !existing.imageUrl,
      });
      if (imageUrl) $set.imageUrl = imageUrl;
    }
    if (body.amenities !== undefined) {
      $set.amenities = parseAmenities(body.amenities);
    }
    if (body.overview !== undefined || body.description !== undefined) {
      const description = String(body.overview ?? body.description).trim();
      if (description.length < 10 || description.length > 3000) {
        throw new ApiError(
          400,
          "Detailed overview must be between 10 and 3000 characters.",
        );
      }
      $set.description = description;
    }

    const nextOpen =
      body.openHour !== undefined
        ? parseNumber(body.openHour, "Opening hour", {
            min: 0,
            max: 23,
            integer: true,
          })
        : existing.openHour;
    const nextClose =
      body.closeHour !== undefined
        ? parseNumber(body.closeHour, "Closing hour", {
            min: 1,
            max: 24,
            integer: true,
          })
        : existing.closeHour;

    if (nextClose <= nextOpen) {
      throw new ApiError(400, "Closing hour must be later than opening hour.");
    }
    if (body.openHour !== undefined) $set.openHour = nextOpen;
    if (body.closeHour !== undefined) $set.closeHour = nextClose;
  }

  // Keep host metadata aligned with verified user identity on owner updates.
  $set.hostName = req.user.name;
  $set.hostEmail = req.user.email;
  $set.ownerId = req.user.id;

  const updated = await studios.findOneAndUpdate(
    ownerFilter(existing, req.user),
    { $set },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(403, "Only the studio owner can edit this studio.");
  }

  res.json({
    success: true,
    message: "Studio updated successfully.",
    studio: updated,
  });
}

/**
 * DELETE /api/studios/:id  (requireAuth, owner only)
 * Removes a studio owned by the authenticated user.
 */
export async function deleteStudio(req, res) {
  const { studios } = collections();
  const existing = await findStudioByIdentifier(studios, req.params.id);
  if (!existing) throw new ApiError(404, "Studio not found.");
  if (!isOwner(existing, req.user)) {
    throw new ApiError(403, "Only the studio owner can delete this studio.");
  }

  const deleted = await studios.deleteOne(ownerFilter(existing, req.user));
  if (!deleted.deletedCount) {
    throw new ApiError(403, "Only the studio owner can delete this studio.");
  }

  res.json({
    success: true,
    message: "Studio deleted successfully.",
    deletedId: existing.id,
  });
}

/**
 * GET /api/studios/:id/availability?date=YYYY-MM-DD
 * Hourly slots for that day with `available` flags.
 */
export async function getAvailability(req, res) {
  const { studios, bookings } = collections();
  const { date } = req.query;

  if (!date || !DATE_RE.test(String(date))) {
    throw new ApiError(400, "date query param is required (YYYY-MM-DD).");
  }

  const studio = await findStudioByIdentifier(studios, req.params.id);
  if (!studio) throw new ApiError(404, "Studio not found.");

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
  const close = studio.closeHour;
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
