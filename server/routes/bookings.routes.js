import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  createBooking,
  listBookings,
  getBooking,
  downloadBookingInvoice,
  cancelBooking,
} from "../controllers/bookings.controller.js";

const router = Router();

// Every booking route requires the HTTPOnly JWT: the identity used by the
// controllers comes from `req.user` (MongoDB), never from the body.
router.post("/", requireAuth, createBooking);
router.get("/", requireAuth, listBookings);
router.get("/:id/invoice", requireAuth, downloadBookingInvoice);
router.get("/:id", requireAuth, getBooking);
router.patch("/:id/cancel", requireAuth, cancelBooking);

export default router;
