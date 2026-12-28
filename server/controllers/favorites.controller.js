import { ObjectId } from "mongodb";
import { ApiError } from "../middleware/error.js";
import { collections } from "../config/db.js";

function userObjectId(userId) {
  if (!ObjectId.isValid(userId)) throw new ApiError(401, "Please sign in again.");
  return new ObjectId(userId);
}

function normalizeStudio(doc) {
  return { ...doc, id: doc.id || String(doc._id) };
}

/** GET /api/users/me/favorites — return the caller's saved studios. */
export async function listFavorites(req, res) {
  const { users, studios } = collections();
  const user = await users.findOne(
    { _id: userObjectId(req.user.id) },
    { projection: { favoriteStudioIds: 1 } },
  );
  if (!user) throw new ApiError(401, "This account no longer exists.");

  const ids = Array.isArray(user.favoriteStudioIds)
    ? user.favoriteStudioIds.filter((id) => typeof id === "string")
    : [];
  if (!ids.length) return res.json({ success: true, favorites: [] });

  const items = await studios.find({ id: { $in: ids } }).toArray();
  const byId = new Map(items.map((studio) => [studio.id, normalizeStudio(studio)]));
  res.json({ success: true, favorites: ids.map((id) => byId.get(id)).filter(Boolean) });
}

/** POST /api/users/me/favorites — save a studio for the authenticated user. */
export async function addFavorite(req, res) {
  const studioId = typeof req.body?.studioId === "string" ? req.body.studioId.trim() : "";
  if (!studioId || studioId.length > 120) throw new ApiError(400, "A valid studioId is required.");

  const { users, studios } = collections();
  const studio = await studios.findOne({ id: studioId }, { projection: { _id: 1 } });
  if (!studio) throw new ApiError(404, "Studio not found.");

  await users.updateOne(
    { _id: userObjectId(req.user.id) },
    { $addToSet: { favoriteStudioIds: studioId }, $set: { updatedAt: new Date() } },
  );
  res.json({ success: true, studioId, saved: true });
}

/** DELETE /api/users/me/favorites/:studioId — remove the caller's saved studio. */
export async function removeFavorite(req, res) {
  const studioId = String(req.params.studioId || "").trim();
  if (!studioId || studioId.length > 120) throw new ApiError(400, "A valid studioId is required.");

  const { users } = collections();
  const result = await users.updateOne(
    { _id: userObjectId(req.user.id) },
    { $pull: { favoriteStudioIds: studioId }, $set: { updatedAt: new Date() } },
  );
  if (!result.matchedCount) throw new ApiError(401, "This account no longer exists.");
  res.json({ success: true, studioId, saved: false });
}
