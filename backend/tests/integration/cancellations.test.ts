import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { createApp } from "../../src/app.js";
import { EventModel } from "../../src/modules/events/event.model.js";
import { UserModel } from "../../src/modules/auth/user.model.js";
import { BookingModel } from "../../src/modules/bookings/booking.model.js";
import { signAccessToken } from "../../src/modules/auth/jwt.js";

const JWT_SECRET = "milestone-four-test-secret-that-exceeds-32-characters";
const NOW = new Date("2026-12-11T10:00:00.000Z");
const EVENT_START = new Date("2030-07-12T18:00:00.000Z");

let mongoReplicaSet: MongoMemoryReplSet;
let ownerToken: string;
let otherUserToken: string;
const app = createApp({
  config: {
    nodeEnv: "test",
    port: 4000,
    mongodbUri: undefined,
    jwtAccessSecret: JWT_SECRET,
    jwtAccessTtl: "15m",
    frontendOrigin: "http://localhost:5173",
    emailProvider: "console",
    otpTtlMinutes: 10,
    otpMaxAttempts: 5,
    otpResendCooldownSeconds: 60,
  },
  clock: { now: () => new Date(NOW) },
});

beforeAll(async () => {
  mongoReplicaSet = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(mongoReplicaSet.getUri());
  await Promise.all([EventModel.init(), UserModel.init(), BookingModel.init()]);
}, 240_000);

beforeEach(async () => {
  await Promise.all([
    BookingModel.deleteMany({}),
    EventModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);

  const [owner, otherUser] = await UserModel.create([
    {
      name: "Booking Owner",
      email: "cancel-owner@example.test",
      passwordHash: "test-hash",
      role: "user",
      emailVerifiedAt: NOW,
    },
    {
      name: "Different Customer",
      email: "cancel-other@example.test",
      passwordHash: "test-hash",
      role: "user",
      emailVerifiedAt: NOW,
    },
  ]);
  if (!owner || !otherUser) {
    throw new Error("Cancellation fixture users were not created.");
  }

  ownerToken = tokenFor(String(owner._id));
  otherUserToken = tokenFor(String(otherUser._id));
});

afterEach(async () => {
  await Promise.all([
    BookingModel.deleteMany({}),
    EventModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoReplicaSet) {
    await mongoReplicaSet.stop();
  }
});

function tokenFor(userId: string): string {
  return signAccessToken(
    { sub: userId, role: "user" },
    { secret: JWT_SECRET, expiresIn: "15m" },
  );
}

async function createEvent(totalSeats = 10) {
  return EventModel.create({
    code: `CAN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    name: "Cancellation Fixture",
    description: "Cancellation integration fixture",
    category: "Theatre",
    venue: "City Hall",
    city: "Bengaluru",
    startsAt: EVENT_START,
    endsAt: null,
    priceMinor: 2400,
    totalSeats,
    seatsAvailable: totalSeats,
    status: "published",
    version: 0,
    deletedAt: null,
  });
}

async function createBooking(quantity = 2, totalSeats = 10) {
  const event = await createEvent(totalSeats);
  const created = await request(app)
    .post(`/api/events/${event._id}/book`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .set("Idempotency-Key", crypto.randomUUID())
    .send({ quantity });
  const booking = await BookingModel.findOne({
    publicReference: created.body.booking?.reference,
  });

  if (created.status !== 201 || !booking) {
    throw new Error("Cancellation fixture booking was not created.");
  }
  return { event, booking };
}

function cancelRequest(bookingId: string, token = ownerToken) {
  return request(app)
    .post(`/api/bookings/${bookingId}/cancel`)
    .set("Authorization", `Bearer ${token}`);
}

describe("booking cancellation", () => {
  it("cancels the owner's confirmed booking and restores its exact quantity", async () => {
    const { event, booking } = await createBooking(2, 10);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(8);

    const response = await cancelRequest(String(booking._id));
    const persistedBooking = await BookingModel.findById(booking._id);
    const persistedEvent = await EventModel.findById(event._id);

    expect(response.status).toBe(200);
    expect(response.body.booking).toEqual(
      expect.objectContaining({
        reference: booking.publicReference,
        status: "cancelled",
        quantity: 2,
        cancelledAt: NOW.toISOString(),
      }),
    );
    expect(persistedBooking?.status).toBe("cancelled");
    expect(persistedBooking?.cancelledAt?.toISOString()).toBe(
      NOW.toISOString(),
    );
    expect(persistedEvent?.seatsAvailable).toBe(10);
    expect(persistedEvent?.seatsAvailable).toBeLessThanOrEqual(
      persistedEvent?.totalSeats ?? -1,
    );
  });

  it("requires authentication and hides another customer's booking", async () => {
    const { booking } = await createBooking();
    const anonymous = await request(app).post(
      `/api/bookings/${booking._id}/cancel`,
    );
    const otherUser = await cancelRequest(String(booking._id), otherUserToken);

    expect(anonymous.status).toBe(401);
    expect(otherUser.status).toBe(404);
    expect((await BookingModel.findById(booking._id))?.status).toBe(
      "confirmed",
    );
  });

  it("returns 404 for a nonexistent booking and invalid booking ID", async () => {
    const missing = await cancelRequest("507f1f77bcf86cd799439011");
    const invalid = await cancelRequest("not-an-object-id");

    expect(missing.status).toBe(404);
    expect(invalid.status).toBe(400);
  });

  it("rejects a second cancellation without restoring inventory again", async () => {
    const { event, booking } = await createBooking(3, 10);
    const first = await cancelRequest(String(booking._id));
    const second = await cancelRequest(String(booking._id));

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("BOOKING_ALREADY_CANCELLED");
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(10);
  });

  it("rejects cancellation after the event starts without restoring seats", async () => {
    const { event, booking } = await createBooking(2, 10);
    await EventModel.updateOne(
      { _id: event._id },
      { $set: { startsAt: new Date(NOW.getTime() - 1) } },
    );

    const response = await cancelRequest(String(booking._id));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("CANCELLATION_WINDOW_CLOSED");
    expect((await BookingModel.findById(booking._id))?.status).toBe(
      "confirmed",
    );
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(8);
  });

  it("rejects bookings in any status other than confirmed", async () => {
    const { event, booking } = await createBooking(2, 10);
    await BookingModel.collection.updateOne(
      { _id: booking._id },
      { $set: { status: "pending" } },
    );

    const response = await cancelRequest(String(booking._id));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BOOKING_NOT_CANCELLABLE");
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(8);
  });

  it("does not cancel when inventory restoration would exceed event capacity", async () => {
    const { event, booking } = await createBooking(2, 10);
    await EventModel.collection.updateOne(
      { _id: event._id },
      { $set: { seatsAvailable: 10 } },
    );

    const response = await cancelRequest(String(booking._id));
    const persistedBooking = await BookingModel.findById(booking._id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVENTORY_RESTORE_CONFLICT");
    expect(persistedBooking?.status).toBe("confirmed");
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(10);
  });

  it("restores inventory once under concurrent cancellation requests", async () => {
    const { event, booking } = await createBooking(4, 10);
    const responses = await Promise.all([
      cancelRequest(String(booking._id)),
      cancelRequest(String(booking._id)),
    ]);
    const persistedBooking = await BookingModel.findById(booking._id);
    const persistedEvent = await EventModel.findById(event._id);

    expect(
      responses.filter((response) => response.status === 200),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(1);
    expect(persistedBooking?.status).toBe("cancelled");
    expect(persistedEvent?.seatsAvailable).toBe(10);
    expect(persistedEvent?.seatsAvailable).toBeLessThanOrEqual(
      persistedEvent?.totalSeats ?? -1,
    );
  });
});
