import { EventModel, type EventDocument } from "./event.model.js";
import type {
  CreateEventInput,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from "./event.schemas.js";
import type { ClientSession } from "mongoose";

export class EventRepository {
  async create(input: CreateEventInput): Promise<EventDocument> {
    return EventModel.create({
      ...input,
      endsAt: input.endsAt ?? null,
      seatsAvailable: input.totalSeats,
      deletedAt: null,
      version: 0,
    });
  }

  async findPublic(
    now: Date,
    query: ListEventsQuery | SearchEventsQuery,
  ): Promise<{ events: EventDocument[]; total: number }> {
    const filter = {
      status: "published" as const,
      deletedAt: null,
      startsAt: { $gt: now },
    };
    const [events, total] = await Promise.all([
      EventModel.find(filter)
        .sort({ [query.sortBy]: query.sortOrder === "asc" ? 1 : -1, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      EventModel.countDocuments(filter),
    ]);
    return { events, total };
  }

  async searchPublic(
    now: Date,
    query: SearchEventsQuery,
  ): Promise<{ events: EventDocument[]; total: number }> {
    const filter: {
      status: "published";
      deletedAt: null;
      startsAt: { $gt: Date };
      $text?: { $search: string; $caseSensitive: false };
      category?: RegExp;
      city?: RegExp;
    } = {
      status: "published",
      deletedAt: null,
      startsAt: { $gt: now },
    };
    if (query.q) {
      filter.$text = { $search: query.q, $caseSensitive: false };
    }
    if (query.category) {
      filter.category = new RegExp(`^${escapeRegex(query.category)}$`, "i");
    }
    if (query.city) {
      filter.city = new RegExp(`^${escapeRegex(query.city)}$`, "i");
    }

    const [events, total] = await Promise.all([
      EventModel.find(filter)
        .sort({ [query.sortBy]: query.sortOrder === "asc" ? 1 : -1, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      EventModel.countDocuments(filter),
    ]);
    return { events, total };
  }

  async findById(id: string): Promise<EventDocument | null> {
    return EventModel.findOne({ _id: id, deletedAt: null });
  }

  async findPublicById(id: string, now: Date): Promise<EventDocument | null> {
    return EventModel.findOne({
      _id: id,
      status: "published",
      deletedAt: null,
      startsAt: { $gt: now },
    });
  }

  async updateWithVersion(
    id: string,
    currentVersion: number,
    updates: Omit<UpdateEventInput, "version">,
    totalSeats: number,
    seatsAvailable: number,
  ): Promise<EventDocument | null> {
    return EventModel.findOneAndUpdate(
      { _id: id, deletedAt: null, version: currentVersion },
      {
        $set: { ...updates, totalSeats, seatsAvailable },
        $inc: { version: 1 },
      },
      { returnDocument: "after", runValidators: true },
    );
  }

  async softDelete(id: string, now: Date): Promise<EventDocument | null> {
    return EventModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $set: { deletedAt: now }, $inc: { version: 1 } },
      { returnDocument: "after" },
    );
  }

  async addSeats(id: string, seats: number): Promise<EventDocument | null> {
    return EventModel.findOneAndUpdate(
      {
        _id: id,
        deletedAt: null,
        totalSeats: { $lte: 1_000_000 - seats },
      },
      {
        $inc: {
          totalSeats: seats,
          seatsAvailable: seats,
          version: 1,
        },
      },
      { returnDocument: "after", runValidators: true },
    );
  }

  async reserveSeats(
    id: string,
    quantity: number,
    now: Date,
    session: ClientSession,
  ) {
    return EventModel.findOneAndUpdate(
      {
        _id: id,
        status: "published",
        deletedAt: null,
        startsAt: { $gt: now },
        seatsAvailable: { $gte: quantity },
      },
      { $inc: { seatsAvailable: -quantity } },
      { session, returnDocument: "after" },
    );
  }

  async findForBookingFailure(id: string, session: ClientSession) {
    return EventModel.findById(id)
      .select("status deletedAt startsAt seatsAvailable")
      .session(session);
  }

  async findForCancellation(id: string, session: ClientSession) {
    return EventModel.findById(id).select("startsAt").session(session);
  }

  async restoreSeats(id: string, quantity: number, session: ClientSession) {
    return EventModel.findOneAndUpdate(
      {
        _id: id,
        $expr: {
          $lte: [{ $add: ["$seatsAvailable", quantity] }, "$totalSeats"],
        },
      },
      { $inc: { seatsAvailable: quantity } },
      { session, returnDocument: "after" },
    );
  }

  async findManagement(
    query: ListEventsQuery,
  ): Promise<{ events: EventDocument[]; total: number }> {
    const filter = { deletedAt: null };
    const [events, total] = await Promise.all([
      EventModel.find(filter)
        .sort({ [query.sortBy]: query.sortOrder === "asc" ? 1 : -1, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      EventModel.countDocuments(filter),
    ]);
    return { events, total };
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
