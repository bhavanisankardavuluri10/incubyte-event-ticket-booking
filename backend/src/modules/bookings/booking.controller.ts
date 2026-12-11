import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../../errors/app-error.js";
import { BookingService } from "./booking.service.js";
import {
  bookingEventIdSchema,
  bookingHistoryQuerySchema,
  createBookingBodySchema,
  createBookingHeadersSchema,
} from "./booking.schemas.js";

export class BookingController {
  constructor(private readonly bookings: BookingService) {}

  create = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const eventId = bookingEventIdSchema.parse(request.params.id);
      const body = createBookingBodySchema.parse(request.body);
      const headers = createBookingHeadersSchema.parse({
        "idempotency-key": request.get("Idempotency-Key"),
      });
      const user = response.locals.user as { id: string };
      const result = await this.bookings.create({
        userId: user.id,
        eventId,
        quantity: body.quantity,
        idempotencyKey: headers["idempotency-key"],
      });
      response
        .status(result.replayed ? 200 : 201)
        .json({ booking: result.booking });
    } catch (error) {
      this.handle(error, next);
    }
  };

  history = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const query = bookingHistoryQuerySchema.parse(request.query);
      const user = response.locals.user as { id: string };
      response.status(200).json(await this.bookings.history(user.id, query));
    } catch (error) {
      this.handle(error, next);
    }
  };

  cancel = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const bookingId = bookingEventIdSchema.parse(request.params.id);
      const user = response.locals.user as { id: string };
      const result = await this.bookings.cancel(bookingId, user.id);
      response.status(200).json(result);
    } catch (error) {
      this.handle(error, next);
    }
  };

  private handle(error: unknown, next: NextFunction): void {
    if (error instanceof ZodError) {
      next(
        new AppError(
          400,
          "VALIDATION_ERROR",
          "The request parameters, headers, or payload are invalid.",
        ),
      );
      return;
    }
    next(error);
  }
}
