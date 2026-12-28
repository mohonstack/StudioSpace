import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getMe, updateMe } from "../controllers/users.controller.js";
import { addFavorite, listFavorites, removeFavorite } from "../controllers/favorites.controller.js";

const router = Router();

// Self-service only: no listing, no creation — registration lives in
// BetterAuth, and identity always comes from the verified JWT.
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateMe);
router.get("/me/favorites", requireAuth, listFavorites);
router.post("/me/favorites", requireAuth, addFavorite);
router.delete("/me/favorites/:studioId", requireAuth, removeFavorite);

export default router;
