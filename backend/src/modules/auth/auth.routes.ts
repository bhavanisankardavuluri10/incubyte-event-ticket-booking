import { Router } from "express";
import type { AppConfig } from "../../config/env.js";
import { authenticate } from "../../middleware/authenticate.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import type { Clock } from "../../clock/clock.js";
import type { EmailService } from "./email.service.js";

export function createAuthRouter(
  config: AppConfig,
  clock: Clock,
  mailer: EmailService,
): Router {
  const router = Router();
  const controller = new AuthController(new AuthService(config, clock, mailer));

  router.post("/register", controller.register);
  router.post("/verify-email", controller.verifyEmail);
  router.post("/resend-verification", controller.resendVerification);
  router.post("/login", controller.login);
  router.get("/me", authenticate(config), controller.me);

  return router;
}
