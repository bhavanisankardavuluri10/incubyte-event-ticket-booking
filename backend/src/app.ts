import { randomUUID } from "node:crypto";
import cors from "cors";
import express, {
  type ErrorRequestHandler,
  type RequestHandler,
} from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import type { Clock } from "./clock/clock.js";
import { systemClock } from "./clock/clock.js";
import { parseEnv, type AppConfig } from "./config/env.js";
import { AppError } from "./errors/app-error.js";
import {
  createEmailService,
  type EmailService,
} from "./modules/auth/email.service.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { createEventRouter } from "./modules/events/event.routes.js";
import { createBookingRouter } from "./modules/bookings/booking.routes.js";

export type AppDependencies = {
  config: AppConfig;
  clock?: Clock;
  mailer?: EmailService;
};

export function createApp(dependencies?: AppDependencies) {
  const config = dependencies?.config ?? parseEnv();
  const clock = dependencies?.clock ?? systemClock;
  const mailer = dependencies?.mailer ?? createEmailService(config);
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: config.frontendOrigin,
      credentials: true,
    }),
  );
  app.use((_request, response, next) => {
    response.locals.requestId = randomUUID();
    response.setHeader("x-request-id", response.locals.requestId);
    next();
  });
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  const authRateLimit: RequestHandler = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many authentication requests. Please try again later.",
      },
    },
  });

  const bookingRateLimit: RequestHandler = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.nodeEnv === "test" ? 1000 : 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many booking requests. Please try again later.",
      },
    },
  });

  app.use("/api/auth", authRateLimit, createAuthRouter(config, clock, mailer));
  app.use("/api/events", createEventRouter(config, clock));
  app.use("/api", bookingRateLimit, createBookingRouter(config, clock));

  app.use((_request, response) => {
    response.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "The requested resource was not found.",
        requestId: response.locals.requestId,
      },
    });
  });

  const errorHandler: ErrorRequestHandler = (
    error,
    _request,
    response,
    next,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (
      error instanceof SyntaxError &&
      "status" in error &&
      error.status === 400
    ) {
      response.status(400).json({
        error: {
          code: "INVALID_JSON",
          message: "The request body contains invalid JSON.",
          requestId: response.locals.requestId,
        },
      });
      return;
    }

    if (error instanceof AppError) {
      response.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          requestId: response.locals.requestId,
        },
      });
      return;
    }

    response.status(500).json({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred.",
        requestId: response.locals.requestId,
      },
    });
  };

  app.use(errorHandler);
  return app;
}

export const app = createApp();
