import { Types } from "mongoose";
import type { Clock } from "../../clock/clock.js";
import { AppError } from "../../errors/app-error.js";
import { EventRepository } from "./event.repository.js";
import type {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from "./event.schemas.js";
import type { EventDocument } from "./event.model.js";

export class EventService {
  constructor(
    private readonly clock: Clock,
    private readonly events = new EventRepository(),
  ) {}

  async create(input: CreateEventInput) {
    this.ensureFutureStart(input.startsAt);
    try {
      const event = await this.events.create(input);
      return toEventDto(event);
    } catch (error) {
      throw mapDuplicateCode(error);
    }
  }

  async list(query: ListEventsQuery) {
    const result = await this.events.findPublic(this.clock.now(), query);
    return toPaginatedDto(result.events, result.total, query);
  }

  async search(query: SearchEventsQuery) {
    const result = await this.events.searchPublic(this.clock.now(), query);
    return toPaginatedDto(result.events, result.total, query);
  }

  async getPublicEvent(id: string) {
    const event = await this.events.findPublicById(id, this.clock.now());
    if (!event) {
      throw notFound();
    }
    return toEventDto(event);
  }

  async update(id: string, input: UpdateEventInput) {
    const { version, ...updates } = input;
    const event = await this.events.findById(id);
    if (!event) {
      throw notFound();
    }

    const startsAt = input.startsAt ?? event.startsAt;
    const endsAt = input.endsAt === undefined ? event.endsAt : input.endsAt;
    this.ensureFutureStart(input.startsAt);
    if (endsAt && endsAt <= startsAt) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Event end time must be after its start time.",
      );
    }

    const soldSeats = event.totalSeats - event.seatsAvailable;
    const totalSeats = input.totalSeats ?? event.totalSeats;
    if (totalSeats < soldSeats) {
      throw new AppError(
        422,
        "CAPACITY_BELOW_SOLD",
        "Total capacity cannot be lower than tickets already sold.",
      );
    }

    try {
      const updated = await this.events.updateWithVersion(
        id,
        version,
        { ...updates, startsAt, endsAt },
        totalSeats,
        totalSeats - soldSeats,
      );
      if (!updated) {
        throw new AppError(
          409,
          "EVENT_VERSION_CONFLICT",
          "The event changed during this update. Reload and retry.",
        );
      }
      return toEventDto(updated);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw mapDuplicateCode(error);
    }
  }

  async delete(id: string) {
    const deleted = await this.events.softDelete(id, this.clock.now());
    if (!deleted) {
      throw notFound();
    }
    return toEventDto(deleted);
  }

  async addSeats(id: string, seats: number) {
    const updated = await this.events.addSeats(id, seats);
    if (updated) {
      return {
        totalSeats: updated.totalSeats,
        seatsAvailable: updated.seatsAvailable,
      };
    }

    if (!(await this.events.findById(id))) {
      throw notFound();
    }

    throw new AppError(
      422,
      "CAPACITY_LIMIT_EXCEEDED",
      "The event capacity limit would be exceeded.",
    );
  }

  async managementList(query: ListEventsQuery) {
    const result = await this.events.findManagement(query);
    return toPaginatedDto(result.events, result.total, query);
  }

  private ensureFutureStart(startsAt: Date | undefined): void {
    if (startsAt && startsAt <= this.clock.now()) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Event start time must be in the future.",
      );
    }
  }
}

function toEventDto(event: EventDocument) {
  return {
    id: String(event._id),
    code: event.code,
    name: event.name,
    description: event.description,
    category: event.category,
    venue: event.venue,
    city: event.city,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt?.toISOString() ?? null,
    priceMinor: event.priceMinor,
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    status: event.status,
    version: event.version,
    deletedAt: event.deletedAt?.toISOString() ?? null,
  };
}

function toPaginatedDto(
  events: EventDocument[],
  total: number,
  query: ListEventsQuery | SearchEventsQuery,
) {
  return {
    events: events.map(toEventDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

function mapDuplicateCode(error: unknown): Error {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    return new AppError(
      409,
      "EVENT_CODE_ALREADY_EXISTS",
      "An event with this code already exists.",
    );
  }
  return error instanceof Error ? error : new Error("Event operation failed.");
}

function notFound(): AppError {
  return new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");
}

export function isValidEventId(id: string): boolean {
  return Types.ObjectId.isValid(id) && /^[a-f\d]{24}$/i.test(id);
}
