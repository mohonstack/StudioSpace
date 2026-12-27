/**
 * Route mounting — one module per resource, all under /api.
 * Mounted by index.js as app.use("/api", apiRoutes).
 */
import { Router } from "express";
import studiosRoutes from "./studios.routes.js";
import bookingsRoutes from "./bookings.routes.js";
import usersRoutes from "./users.routes.js";

const router = Router();

router.use("/studios", studiosRoutes);
router.use("/bookings", bookingsRoutes);
router.use("/users", usersRoutes);

export default router;
