import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getMe, updateMe } from "../controllers/users.controller.js";

const router = Router();

// Self-service only: no listing, no creation — registration lives in
// BetterAuth, and identity always comes from the verified JWT.
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateMe);

export default router;
