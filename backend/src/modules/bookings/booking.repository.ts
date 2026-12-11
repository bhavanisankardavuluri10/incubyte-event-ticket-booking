import type { ClientSession, Types } from "mongoose";
import { BookingModel, type BookingDocument } from "./booking.model.js";
import { EventModel } from "../events/event.model.js";
import type { BookingHistoryQuery } from "./booking.schemas.js";

export class BookingRepository {
  async findByIdempotency(
    userId: string,
    idempotencyKey: string,
    session?: ClientSession,
  ): Promise<BookingDocument | null> {
    let query = BookingModel.findOne({ userId, idempotencyKey }).select(
      "+idempotencyKey +requestFingerprint",
    );
    if (session) {
      query = query.session(session);
    }
    return query;
  }

  async create(
    booking: {
      publicReference: string;
      userId: Types.ObjectId;
      eventId: Types.ObjectId;
      quantity: number;
      unitPriceMinor: number;
      totalPriceMinor: number;
      status: "confirmed";
      bookedAt: Date;
      cancelledAt: null;
      idempotencyKey: string;
      requestFingerprint: string;
    },
    session: ClientSession,
  ): Promise<BookingDocument> {
    const [created] = await BookingModel.create([booking], { session });
    if (!created) {
      throw new Error("Booking persistence returned no document.");
    }
    return created;
  }

  async findHistory(
    userId: string,
    query: BookingHistoryQuery,
  ): Promise<{ bookings: BookingDocument[]; total: number }> {
    const filter = { userId };
    const [bookings, total] = await Promise.all([
      BookingModel.find(filter)
        .sort({ bookedAt: query.sortOrder === "asc" ? 1 : -1, _id: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      BookingModel.countDocuments(filter),
    ]);
    return { bookings, total };
  }

  async findEventsByIds(eventIds: Types.ObjectId[]) {
    return EventModel.find({ _id: { $in: eventIds } })
      .select("name code category venue city startsAt")
      .lean();
  }

  async findOwnedById(
    bookingId: string,
    userId: string,
    session: ClientSession,
  ): Promise<BookingDocument | null> {
    return BookingModel.findOne({ _id: bookingId, userId }).session(session);
  }

  async cancelConfirmed(
    bookingId: string,
    userId: string,
    cancelledAt: Date,
    session: ClientSession,
  ): Promise<BookingDocument | null> {
    return BookingModel.findOneAndUpdate(
      { _id: bookingId, userId, status: "confirmed" },
      { $set: { status: "cancelled", cancelledAt } },
      { session, returnDocument: "after" },
    );
  }
}
