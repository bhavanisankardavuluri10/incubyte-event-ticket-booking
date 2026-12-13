import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../../errors/app-error.js";
import { EventService, isValidEventId } from "./event.service.js";
import {
  addSeatsSchema,
  createEventSchema,
  eventIdSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from "./event.schemas.js";

export class EventController {
  constructor(private readonly events: EventService) {}

  create = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const input = createEventSchema.parse(request.body);
      const event = await this.events.create(input);
      response.status(201).json({ event });
    } catch (error) {
      this.handle(error, next);
    }
  };

  list = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const query = listEventsQuerySchema.parse(request.query);
      response.status(200).json(await this.events.list(query));
    } catch (error) {
      this.handle(error, next);
    }
  };

  search = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const query = searchEventsQuerySchema.parse(request.query);
      response.status(200).json(await this.events.search(query));
    } catch (error) {
      this.handle(error, next);
    }
  };

  getById = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const id = this.parseId(request.params.id);
      const event = await this.events.getPublicEvent(id);
      response.status(200).json({ event });
    } catch (error) {
      this.handle(error, next);
    }
  };

  update = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const id = this.parseId(request.params.id);
      const input = updateEventSchema.parse(request.body);
      const event = await this.events.update(id, input);
      response.status(200).json({ event });
    } catch (error) {
      this.handle(error, next);
    }
  };

  remove = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const id = this.parseId(request.params.id);
      const event = await this.events.delete(id);
      response.status(200).json({ event });
    } catch (error) {
      this.handle(error, next);
    }
  };

  addSeats = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const id = this.parseId(request.params.id);
      const input = addSeatsSchema.parse(request.body);
      const inventory = await this.events.addSeats(id, input.seats);
      response.status(200).json({ inventory });
    } catch (error) {
      this.handle(error, next);
    }
  };

  managementList = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const query = listEventsQuerySchema.parse(request.query);
      response.status(200).json(await this.events.managementList(query));
    } catch (error) {
      this.handle(error, next);
    }
  };

  private parseId(value: string | string[] | undefined): string {
    const parsed = eventIdSchema.safeParse(value);
    if (!parsed.success || !isValidEventId(parsed.data)) {
      throw new AppError(400, "INVALID_EVENT_ID", "The event ID is invalid.");
    }
    return parsed.data;
  }

  private handle(error: unknown, next: NextFunction): void {
    if (error instanceof ZodError) {
      next(
        new AppError(
          400,
          "VALIDATION_ERROR",
          "The request parameters or payload are invalid.",
        ),
      );
      return;
    }
    next(error);
  }
}
