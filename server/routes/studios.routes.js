import { Router } from "express";
import {
  listStudios,
  getStudio,
  getAvailability,
} from "../controllers/studios.controller.js";

const router = Router();

// Public catalog. Static path segments are declared before /:id so
// "/availability" style paths can never be swallowed by the param route.
router.get("/", listStudios);
router.get("/:id/availability", getAvailability);
router.get("/:id", getStudio);

export default router;
