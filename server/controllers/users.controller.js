/**
 * Users controller — the authenticated caller's own profile.
 *
 * Registration and login happen ONLY in BetterAuth (email/password and
 * Google) — this API deliberately has no create-user endpoint, so no
 * backdoor can bypass password hashing or Google verification.
 *
 * The `users` collection is BetterAuth's `user` collection:
 *   - GET  /api/users/me   → fresh profile from MongoDB (via requireAuth)
 *   - PATCH /api/users/me  → update name/image only; email (identity) and
 *     _id are never writable, and no id/email is ever read from the body
 */
import { ApiError } from "../middleware/error.js";
import { collections } from "../config/db.js";

/**
 * GET /api/users/me  (requireAuth)
 * `req.user` was re-read from MongoDB during verification, so this always
 * reflects the current database state (fresh name/photo, deleted account
 * already rejected upstream).
 */
export async function getMe(req, res) {
  const { users } = collections();
  const user = await users.findOne({ email: req.user.email });
  if (!user) throw new ApiError(401, "This account no longer exists.");

  res.json({
    success: true,
    user: {
      id: String(user._id),
      name: user.name || "",
      email: user.email,
      image: user.image || "",
      createdAt: user.createdAt ?? null,
    },
  });
}

/**
 * PATCH /api/users/me  (requireAuth)
 * Writable: name, image (photo). Everything else — email, id, roles —
 * is out of reach for this endpoint by design.
 */
export async function updateMe(req, res) {
  const { users } = collections();
  const { name, image } = req.body || {};

  const $set = { updatedAt: new Date() };
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) {
      throw new ApiError(400, "name cannot be blank.");
    }
    if (name.trim().length > 100) {
      throw new ApiError(400, "name must be 100 characters or fewer.");
    }
    $set.name = name.trim();
  }
  if (image !== undefined) {
    if (image !== null && typeof image !== "string") {
      throw new ApiError(400, "image must be a string URL or null.");
    }
    $set.image = image;
  }

  // Matched on the JWT identity — a crafted body cannot touch another user.
  const updated = await users.findOneAndUpdate(
    { email: req.user.email },
    { $set },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(401, "This account no longer exists.");

  res.json({
    success: true,
    message: "Profile updated.",
    user: {
      id: String(updated._id),
      name: updated.name || "",
      email: updated.email,
      image: updated.image || "",
      createdAt: updated.createdAt ?? null,
    },
  });
}
