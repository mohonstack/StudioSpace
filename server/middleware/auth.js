/**
 * Authentication + authorization middleware.
 *
 * The Next.js client mints a short-lived JWT from the server-verified
 * BetterAuth session (POST /api/token) and stores it in an HTTPOnly cookie
 * (`studiospace_token`) — the browser JS can neither read nor forge it.
 *
 * Security rules enforced here:
 *   - the token only proves *who* the caller is; identity is re-read from
 *     MongoDB (`user` collection — BetterAuth owns it) on every request, so
 *     a deleted account loses access immediately instead of at expiry
 *   - identity fields in request bodies (name/email/…) are NEVER trusted:
 *     controllers must use `req.user`
 *   - the cookie is preferred; `Authorization: Bearer …` is accepted as a
 *     fallback for non-browser clients (curl, tests) — same signature check
 */
import jwt from "jsonwebtoken";
import { ApiError } from "./error.js";
import { collections } from "../config/db.js";

/** Cookie name set by the Next.js /api/token route (HTTPOnly). */
export const JWT_COOKIE = "studiospace_token";

/** Minimal cookie-header parsing (no cookie-parser dependency). */
export function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

/** Extracts the JWT from the HTTPOnly cookie first, then the Bearer header. */
function extractToken(req) {
  const fromCookie = readCookie(req, JWT_COOKIE);
  if (fromCookie) return fromCookie;
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : null;
}

/**
 * Verifies the JWT and attaches `req.user` from the database.
 * Throws 401 for missing/invalid/expired tokens or deleted accounts.
 */
export async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw new ApiError(401, "You must be signed in.");

    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, "Server JWT configuration is missing.");
    }

    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch (err) {
      throw new ApiError(
        401,
        err.name === "TokenExpiredError"
          ? "Session expired. Please sign in again."
          : "Invalid session.",
      );
    }

    if (!payload || typeof payload.email !== "string" || !payload.email.trim()) {
      throw new ApiError(401, "Invalid session.");
    }

    const { users } = collections();
    // The database — never the token — is the source of truth for identity.
    // Looked up by email because that is the stable BetterAuth key shared
    // between the token payload and the `user` document.
    const user = await users.findOne({ email: payload.email });
    if (!user) {
      throw new ApiError(
        401,
        "This account no longer exists. Please sign in again.",
      );
    }

    req.user = {
      id: String(user._id),
      email: user.email,
      name: user.name || "",
      image: user.image || "",
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Attaches req.user when a valid token is present, but never rejects the
 * request. Used by endpoints that show public data to visitors and extra
 * data to owners.
 */
export async function optionalAuth(req, res, next) {
  await requireAuth(req, res, (err) => {
    if (err) req.user = undefined;
    next();
  });
}
