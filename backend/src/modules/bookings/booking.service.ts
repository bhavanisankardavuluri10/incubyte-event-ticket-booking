import { createHash, randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import type { Clock } from "../../clock/clock.js";
import { AppError } from "../../errors/app-error.js";
import { EventRepository } from "../events/event.repository.js";
import type { BookingDocument } from "./booking.model.js";
import { BookingRepository } from "./booking.repository.js";
import type { BookingHistoryQuery } from "./booking.schemas.js";

type CreateBookingInput = {
  userId: string;
  eventId: string;
  quantity: number;
  idempotencyKey: string;
};

type BookingResult = {
  booking: ReturnType<typeof toBookingDto>;
  replayed: boolean;
};

export class BookingService {
  constructor(
    private readonly clock: Clock,
    private readonly bookings = new BookingRepository(),
    private readonly events = new EventRepository(),
  ) {}

  async create(input: CreateBookingInput): Promise<BookingResult> {
    const requestFingerprint = fingerprint(input.eventId, input.quantity);
    const session = await mongoose.startSession();

    try {
      const result = await session.withTransaction<BookingResult>(
        async () => {
          const existing = await this.bookings.findByIdempotency(
            input.userId,
            input.idempotencyKey,
            session,
          );
          if (existing) {
            this.assertMatchingFingerprint(existing, requestFingerprint);
            return { booking: toBookingDto(existing), replayed: true };
          }

          const now = this.clock.now();
          const event = await this.events.reserveSeats(
            input.eventId,
            input.quantity,
            now,
            session,
          );
          if (!event) {
            const currentEvent = await this.events.findForBookingFailure(
              input.eventId,
              session,
            );
            this.throwReservationError(currentEvent, input.quantity, now);
          }

          const totalPriceMinor = event.priceMinor * input.quantity;
          if (!Number.isSafeInteger(totalPriceMinor)) {
            throw new AppError(
              422,
              "BOOKING_TOTAL_UNSAFE",
              "The booking total exceeds the supported integer amount.",
            );
          }

          const booking = await this.bookings.create(
            {
              publicReference: `BK-${randomUUID().toUpperCase()}`,
              userId: new Types.ObjectId(input.userId),
              eventId: new Types.ObjectId(input.eventId),
              quantity: input.quantity,
              unitPriceMinor: event.priceMinor,
              totalPriceMinor,
              status: "confirmed",
              bookedAt: now,
              cancelledAt: null,
              idempotencyKey: input.idempotencyKey,
              requestFingerprint,
            },
            session,
          );

          return { booking: toBookingDto(booking), replayed: false };
        },
        {
          readPreference: "primary",
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" },
          maxCommitTimeMS: 5_000,
        },
      );

      if (!result) {
        throw new Error("Booking transaction completed without a result.");
      }
      return result;
    } catch (error) {
      if (isIdempotencyDuplicate(error)) {
        const winner = await this.bookings.findByIdempotency(
          input.userId,
          input.idempotencyKey,
        );
        if (winner) {
          this.assertMatchingFingerprint(winner, requestFingerprint);
          return { booking: toBookingDto(winner), replayed: true };
        }
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async history(userId: string, query: BookingHistoryQuery) {
    const result = await this.bookings.findHistory(userId, query);
    const eventIds = result.bookings.map((booking) => booking.eventId);
    const events = await this.bookings.findEventsByIds(eventIds);
    const eventsById = new Map(
      events.map((event) => [String(event._id), event]),
    );

    return {
      bookings: result.bookings.map((booking) => ({
        ...toBookingDto(booking),
        event: (() => {
          const event = eventsById.get(String(booking.eventId));
          return event
            ? {
                id: String(event._id),
                code: event.code,
                name: event.name,
                category: event.category,
                venue: event.venue,
                city: event.city,
                startsAt: event.startsAt.toISOString(),
              }
            : null;
        })(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / query.limit),
      },
    };
  }

  async cancel(bookingId: string, userId: string) {
    const session = await mongoose.startSession();

    try {
      const result = await session.withTransaction(
        async () => {
          const booking = await this.bookings.findOwnedById(
            bookingId,
            userId,
            session,
          );
          if (!booking) {
            throw new AppError(
              404,
              "BOOKING_NOT_FOUND",
              "The booking was not found.",
            );
          }
          if (booking.status === "cancelled") {
            throw new AppError(
              409,
              "BOOKING_ALREADY_CANCELLED",
              "The booking has already been cancelled.",
            );
          }
          if (booking.status !== "confirmed") {
            throw new AppError(
              409,
              "BOOKING_NOT_CANCELLABLE",
              "The booking is not in a cancellable state.",
            );
          }

          const now = this.clock.now();
          const event = await this.events.findForCancellation(
            String(booking.eventId),
            session,
          );
          if (!event) {
            throw new AppError(
              409,
              "EVENT_UNAVAILABLE",
              "The booking event is no longer available.",
            );
          }
          if (event.startsAt <= now) {
            throw new AppError(
              422,
              "CANCELLATION_WINDOW_CLOSED",
              "This booking can no longer be cancelled.",
            );
          }

          const cancelled = await this.bookings.cancelConfirmed(
            bookingId,
            userId,
            now,
            session,
          );
          if (!cancelled) {
            throw new AppError(
              409,
              "BOOKING_STATE_CONFLICT",
              "The booking changed while cancellation was in progress.",
            );
          }

          const restoredEvent = await this.events.restoreSeats(
            String(booking.eventId),
            booking.quantity,
            session,
          );
          if (!restoredEvent) {
            throw new AppError(
              409,
              "INVENTORY_RESTORE_CONFLICT",
              "Event inventory could not be restored safely.",
            );
          }

          return {
            booking: {
              ...toBookingDto(cancelled),
              cancelledAt: cancelled.cancelledAt?.toISOString() ?? null,
            },
          };
        },
        {
          readPreference: "primary",
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" },
          maxCommitTimeMS: 5_000,
        },
      );

      if (!result) {
        throw new Error("Cancellation transaction completed without a result.");
      }
      return result;
    } finally {
      await session.endSession();
    }
  }

  private assertMatchingFingerprint(
    booking: BookingDocument,
    requestFingerprint: string,
  ): void {
    if (booking.requestFingerprint !== requestFingerprint) {
      throw new AppError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "This idempotency key was already used for a different booking request.",
      );
    }
  }

  private throwReservationError(
    event: Awaited<ReturnType<EventRepository["findForBookingFailure"]>>,
    quantity: number,
    now: Date,
  ): never {
    if (!event) {
      throw new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");
    }
    if (
      event.status !== "published" ||
      event.deletedAt !== null ||
      event.startsAt <= now
    ) {
      throw new AppError(
        409,
        "EVENT_UNAVAILABLE",
        "This event is not available for booking.",
      );
    }
    if (event.seatsAvailable < quantity) {
      throw new AppError(
        409,
        "EVENT_SOLD_OUT",
        "Not enough tickets are available.",
      );
    }
    throw new AppError(
      409,
      "EVENT_UNAVAILABLE",
      "This event is not available for booking.",
    );
  }
}

function fingerprint(eventId: string, quantity: number): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        operation: "create-event-booking",
        eventId: eventId.toLowerCase(),
        quantity,
      }),
    )
    .digest("hex");
}

function toBookingDto(booking: BookingDocument) {
  return {
    id: String(booking._id),
    reference: booking.publicReference,
    eventId: String(booking.eventId),
    quantity: booking.quantity,
    unitPriceMinor: booking.unitPriceMinor,
    totalPriceMinor: booking.totalPriceMinor,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
  };
}

function isIdempotencyDuplicate(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  if (error.code !== 11000) {
    return false;
  }

  if (
    !("keyPattern" in error) ||
    typeof error.keyPattern !== "object" ||
    error.keyPattern === null
  ) {
    return false;
  }
  return "userId" in error.keyPattern && "idempotencyKey" in error.keyPattern;
}
