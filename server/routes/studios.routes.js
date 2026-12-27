import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listStudios,
  listMyStudios,
  createStudio,
  getStudio,
  updateStudio,
  deleteStudio,
  getAvailability,
  listStudioReviews,
  createStudioReview,
  deleteStudioReview,
} from "../controllers/studios.controller.js";

const router = Router();

// Static path segments are declared before /:id so "/mine" and
// "/availability" can never be swallowed by the param route.
router.get("/", listStudios);
router.get("/mine", requireAuth, listMyStudios);
router.post("/", requireAuth, createStudio);
router.get("/:id/availability", getAvailability);
router.get("/:id/reviews", listStudioReviews);
router.post("/:id/reviews", requireAuth, createStudioReview);
router.delete("/:id/reviews/:reviewId", requireAuth, deleteStudioReview);
router.get("/:id", getStudio);
router.put("/:id", requireAuth, updateStudio);
router.patch("/:id", requireAuth, updateStudio);
router.delete("/:id", requireAuth, deleteStudio);

export default router;
