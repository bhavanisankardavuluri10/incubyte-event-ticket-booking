import { Router } from "express";
import type { AppConfig } from "../../config/env.js";
import type { Clock } from "../../clock/clock.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireVerifiedEmail } from "../../middleware/require-verified-email.js";
import { BookingController } from "./booking.controller.js";
import { BookingService } from "./booking.service.js";

export function createBookingRouter(config: AppConfig, clock: Clock): Router {
  const router = Router();
  const controller = new BookingController(new BookingService(clock));

  router.post(
    "/events/:id/book",
    authenticate(config),
    requireVerifiedEmail,
    controller.create,
  );
  router.get("/bookings/me", authenticate(config), controller.history);
  router.post("/bookings/:id/cancel", authenticate(config), controller.cancel);

  return router;
}
