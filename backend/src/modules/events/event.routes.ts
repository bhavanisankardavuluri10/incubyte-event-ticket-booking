import { Router } from "express";
import type { Clock } from "../../clock/clock.js";
import type { AppConfig } from "../../config/env.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRoles } from "../../middleware/authorize.js";
import { EventController } from "./event.controller.js";
import { EventService } from "./event.service.js";

export function createEventRouter(config: AppConfig, clock: Clock): Router {
  const router = Router();
  const controller = new EventController(new EventService(clock));
  const requireAdmin = [authenticate(config), requireRoles("admin")];

  router.get("/search", controller.search);
  router.get("/", controller.list);
  router.get("/admin", ...requireAdmin, controller.managementList);
  router.get("/:id", controller.getById);
  router.post("/", ...requireAdmin, controller.create);
  router.put("/:id", ...requireAdmin, controller.update);
  router.delete("/:id", ...requireAdmin, controller.remove);
  router.post("/:id/add-seats", ...requireAdmin, controller.addSeats);

  return router;
}
