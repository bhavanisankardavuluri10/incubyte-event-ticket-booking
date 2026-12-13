import mongoose, {
  type HydratedDocument,
  type Model,
  Schema,
  Types,
} from "mongoose";

export type BookingStatus = "confirmed" | "cancelled";

export type BookingRecord = {
  publicReference: string;
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  quantity: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  idempotencyKey: string;
  requestFingerprint: string;
};

export type BookingDocument = HydratedDocument<BookingRecord>;

const bookingSchema = new Schema<BookingRecord>(
  {
    publicReference: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      validate: Number.isSafeInteger,
    },
    unitPriceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    totalPriceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
      required: true,
    },
    bookedAt: { type: Date, required: true },
    cancelledAt: { type: Date, default: null },
    idempotencyKey: { type: String, required: true, select: false },
    requestFingerprint: { type: String, required: true, select: false },
  },
  { timestamps: false, versionKey: false },
);

bookingSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, name: "booking_idempotency_scope_unique" },
);
bookingSchema.index(
  { userId: 1, bookedAt: -1 },
  { name: "user_booking_history" },
);
bookingSchema.index(
  { eventId: 1, bookedAt: -1 },
  { name: "event_booking_history" },
);

export const BookingModel: Model<BookingRecord> =
  mongoose.models.Booking ??
  mongoose.model<BookingRecord>("Booking", bookingSchema);
