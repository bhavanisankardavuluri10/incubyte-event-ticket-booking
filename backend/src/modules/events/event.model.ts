import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export type EventStatus = "published" | "cancelled" | "draft";

export type EventRecord = {
  code: string;
  name: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  startsAt: Date;
  endsAt: Date | null;
  priceMinor: number;
  totalSeats: number;
  seatsAvailable: number;
  status: EventStatus;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type EventDocument = HydratedDocument<EventRecord>;

const eventSchema = new Schema<EventRecord>(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 32,
      match: /^[A-Z0-9][A-Z0-9-]*$/,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    category: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    priceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    status: {
      type: String,
      enum: ["published", "cancelled", "draft"],
      default: "published",
      required: true,
    },
    version: { type: Number, default: 0, min: 0, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

eventSchema.index({ code: 1 }, { unique: true, name: "event_code_unique" });
eventSchema.index(
  { status: 1, deletedAt: 1, startsAt: 1 },
  { name: "public_events_by_start" },
);
eventSchema.index(
  { city: 1, category: 1, startsAt: 1 },
  { name: "events_by_city_category_start" },
);
eventSchema.index(
  { name: "text", category: "text", venue: "text", city: "text", code: "text" },
  { name: "event_search_text" },
);
eventSchema.pre("validate", function validateSeatInvariant() {
  if (this.seatsAvailable > this.totalSeats) {
    this.invalidate(
      "seatsAvailable",
      "Available seats cannot exceed total seats.",
    );
  }
});

eventSchema.set("toJSON", {
  transform: (_document, returned) => {
    const safeReturned = returned as Record<string, unknown>;
    safeReturned.id = String(safeReturned._id);
    delete safeReturned._id;
    delete safeReturned.__v;
    delete safeReturned.createdAt;
    delete safeReturned.updatedAt;
    return returned;
  },
});

export const EventModel: Model<EventRecord> =
  mongoose.models.Event ?? mongoose.model<EventRecord>("Event", eventSchema);
