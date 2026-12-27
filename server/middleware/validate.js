/**
 * Reusable validation utilities + boot-time environment checks.
 *
 * Deliberately dependency-free (no schema library): the foundation only
 * needs field presence/format checks, which small helpers do clearly.
 * Express 5 forwards rejected async handlers to the central error
 * handler, so controllers simply `throw new ApiError(...)`.
 */
import { ApiError } from "./error.js";

/** Upper bound a client may request for one page of results. */
export const MAX_PAGE_SIZE = 100;

/** Common formats reused across controllers. */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^\d{2}:00$/;
export const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

/** Parses & validates an ObjectId-looking param, returns false otherwise. */
export function validObjectId(value) {
  return typeof value === "string" && OBJECT_ID_RE.test(value);
}

/** Throws 400 when `value` is missing/blank or fails `check`. */
export function requireField(value, message, check) {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new ApiError(400, message);
  }
  if (check && !check(value)) throw new ApiError(400, message);
  return typeof value === "string" ? value.trim() : value;
}

/** Throws 400 unless every listed field is present in `body`. */
export function requireFields(body, fields) {
  for (const field of fields) {
    requireField(body?.[field], `${field} is required.`);
  }
  return body;
}

/**
 * Reads `page` / `limit` from a query object with safe bounds.
 * `defaultLimit` lets a dense list (e.g. the public catalog) start smaller
 * than a dashboard list without every caller repeating the clamping logic.
 */
export function parsePagination(query = {}, defaultLimit = 50) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(query.limit, 10) || defaultLimit),
  );
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * Fails fast at boot when a required environment variable is missing/blank.
 * Credentials must come from the environment — this turns a cryptic
 * "querySrv ECONNREFUSED" during the first request into a clear startup
 * error instead.
 */
export function assertEnv(...names) {
  const missing = names.filter(
    (name) => !process.env[name] || !String(process.env[name]).trim(),
  );
  if (missing.length) {
    throw new Error(
      `Missing required environment variable${missing.length > 1 ? "s" : ""}: ` +
        `${missing.join(", ")}. Add them to the server .env file.`,
    );
  }
}
