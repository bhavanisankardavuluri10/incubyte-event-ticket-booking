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
  vi,
} from "vitest";
import { createApp } from "../../src/app.js";
import { EventModel } from "../../src/modules/events/event.model.js";
import { UserModel } from "../../src/modules/auth/user.model.js";
import { BookingModel } from "../../src/modules/bookings/booking.model.js";
import { signAccessToken } from "../../src/modules/auth/jwt.js";

const JWT_SECRET = "milestone-three-test-secret-that-exceeds-32-characters";
const NOW = new Date("2026-12-11T10:00:00.000Z");
const EVENT_START = new Date("2030-07-12T18:00:00.000Z");

let mongoReplicaSet: MongoMemoryReplSet;
let verifiedUserId: string;
let verifiedUserToken: string;
let secondUserToken: string;
let unverifiedUserToken: string;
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

  const [verified, second, unverified] = await UserModel.create([
    {
      name: "Verified Customer",
      email: "verified@example.test",
      passwordHash: "test-hash",
      role: "user",
      emailVerifiedAt: NOW,
    },
    {
      name: "Second Customer",
      email: "second@example.test",
      passwordHash: "test-hash",
      role: "user",
      emailVerifiedAt: NOW,
    },
    {
      name: "Unverified Customer",
      email: "unverified@example.test",
      passwordHash: "test-hash",
      role: "user",
      emailVerifiedAt: null,
    },
  ]);

  if (!verified || !second || !unverified) {
    throw new Error("Booking test users were not created.");
  }

  verifiedUserId = String(verified._id);
  verifiedUserToken = accessToken(verifiedUserId, "user");
  secondUserToken = accessToken(String(second._id), "user");
  unverifiedUserToken = accessToken(String(unverified._id), "user");
});

afterEach(async () => {
  vi.restoreAllMocks();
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

function accessToken(userId: string, role: "user" | "admin" = "user"): string {
  return signAccessToken(
    { sub: userId, role },
    { secret: JWT_SECRET, expiresIn: "15m" },
  );
}

async function createEvent(seatsAvailable = 10, priceMinor = 12550) {
  const event = await EventModel.create({
    code: `EVT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    name: "Transaction Concert",
    description: "Booking integration fixture",
    category: "Concerts",
    venue: "City Hall",
    city: "Bengaluru",
    startsAt: EVENT_START,
    endsAt: null,
    priceMinor,
    totalSeats: seatsAvailable,
    seatsAvailable,
    status: "published",
    version: 0,
    deletedAt: null,
  });
  return event;
}

function bookingRequest(
  eventId: string,
  token = verifiedUserToken,
  quantity = 1,
  idempotencyKey: string = crypto.randomUUID(),
) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .set("Idempotency-Key", idempotencyKey)
    .send({ quantity });
}

describe("booking creation", () => {
  it("creates a booking, snapshots paise pricing, and decrements inventory", async () => {
    const event = await createEvent(5, 12550);
    const response = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      2,
    );
    const persistedEvent = await EventModel.findById(event._id);
    const bookings = await BookingModel.find({ userId: verifiedUserId });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual(
      expect.objectContaining({
        eventId: String(event._id),
        quantity: 2,
        unitPriceMinor: 12550,
        totalPriceMinor: 25100,
        status: "confirmed",
      }),
    );
    expect(response.body.booking.reference).toEqual(expect.any(String));
    expect(response.body.booking.id).toBe(String(bookings[0]?._id));
    expect(response.body.booking).not.toHaveProperty("_id");
    expect(response.body.booking).not.toHaveProperty("idempotencyKey");
    expect(persistedEvent?.seatsAvailable).toBe(3);
    expect(bookings).toHaveLength(1);
  });

  it("requires authentication and verified email", async () => {
    const event = await createEvent(4);
    const anonymous = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set("Idempotency-Key", crypto.randomUUID())
      .send({ quantity: 1 });
    const unverified = await bookingRequest(
      String(event._id),
      unverifiedUserToken,
      1,
    );

    expect(anonymous.status).toBe(401);
    expect(unverified.status).toBe(403);
    expect(unverified.body.error.code).toBe("EMAIL_NOT_VERIFIED");
    expect(await BookingModel.countDocuments()).toBe(0);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(4);
  });

  it.each([
    ["invalid event ID", "not-an-object-id", { quantity: 1 }, 400],
    ["zero quantity", undefined, { quantity: 0 }, 400],
    ["negative quantity", undefined, { quantity: -1 }, 400],
    ["fractional quantity", undefined, { quantity: 1.5 }, 400],
    ["quantity above limit", undefined, { quantity: 11 }, 400],
    ["string quantity", undefined, { quantity: "2" }, 400],
  ])("rejects %s", async (_label, eventId, body, expectedStatus) => {
    const event = await createEvent(20);
    const targetId = typeof eventId === "string" ? eventId : String(event._id);
    const response = await request(app)
      .post(`/api/events/${targetId}/book`)
      .set("Authorization", `Bearer ${verifiedUserToken}`)
      .set("Idempotency-Key", crypto.randomUUID())
      .send(body);

    expect(response.status).toBe(expectedStatus);
  });

  it("rejects missing events and insufficient inventory without decrementing", async () => {
    const missing = await bookingRequest(
      "507f1f77bcf86cd799439011",
      verifiedUserToken,
      1,
    );
    const event = await createEvent(2);
    const unavailable = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      3,
    );

    expect(missing.status).toBe(404);
    expect(unavailable.status).toBe(409);
    expect(unavailable.body.error.code).toBe("EVENT_SOLD_OUT");
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(2);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it.each([
    ["started", { startsAt: new Date("2026-12-11T09:59:59.000Z") }],
    ["draft", { status: "draft" }],
    ["cancelled", { status: "cancelled" }],
    ["deleted", { deletedAt: NOW }],
  ])("rejects %s events", async (_label, overrides) => {
    const event = await createEvent(3);
    await EventModel.updateOne({ _id: event._id }, { $set: overrides });
    const response = await bookingRequest(String(event._id));

    expect(response.status).toBe(409);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it("does not consume inventory when booking persistence fails", async () => {
    const event = await createEvent(3);
    vi.spyOn(BookingModel, "create").mockRejectedValueOnce(
      new Error("simulated persistence failure"),
    );

    const response = await bookingRequest(String(event._id));
    const persistedEvent = await EventModel.findById(event._id);

    expect(response.status).toBe(500);
    expect(response.body.error).not.toHaveProperty("stack");
    expect(persistedEvent?.seatsAvailable).toBe(3);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it("rejects totals outside safe integer paise without reserving inventory", async () => {
    const event = await createEvent(5, Number.MAX_SAFE_INTEGER);
    const response = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      2,
    );

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("BOOKING_TOTAL_UNSAFE");
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(5);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it("keeps the original price snapshot after event price changes", async () => {
    const event = await createEvent(4, 3750);
    const response = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      2,
    );
    await EventModel.updateOne(
      { _id: event._id },
      { $set: { priceMinor: 9900 } },
    );
    const booking = await BookingModel.findOne({
      publicReference: response.body.booking.reference,
    });

    expect(response.status).toBe(201);
    expect(booking?.unitPriceMinor).toBe(3750);
    expect(booking?.totalPriceMinor).toBe(7500);
  });

  it("rejects client-supplied ownership, status, or price fields", async () => {
    const event = await createEvent(3);
    const response = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set("Authorization", `Bearer ${verifiedUserToken}`)
      .set("Idempotency-Key", crypto.randomUUID())
      .send({
        quantity: 1,
        userId: new mongoose.Types.ObjectId().toString(),
        status: "cancelled",
        unitPriceMinor: 1,
        totalPriceMinor: 1,
      });

    expect(response.status).toBe(400);
    expect(await BookingModel.countDocuments()).toBe(0);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(3);
  });
});

describe("booking idempotency", () => {
  it("returns the original result for the same key and request", async () => {
    const event = await createEvent(5);
    const key = crypto.randomUUID();
    const first = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      2,
      key,
    );
    const retry = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      2,
      key,
    );

    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.booking).toEqual(first.body.booking);
    expect(await BookingModel.countDocuments()).toBe(1);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(3);
  });

  it("rejects reusing a key with a different quantity", async () => {
    const event = await createEvent(8);
    const key = crypto.randomUUID();
    const first = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      1,
      key,
    );
    const changed = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      2,
      key,
    );

    expect(first.status).toBe(201);
    expect(changed.status).toBe(409);
    expect(changed.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await BookingModel.countDocuments()).toBe(1);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(7);
  });

  it("creates one booking for concurrent same-key retries", async () => {
    const event = await createEvent(8);
    const key = crypto.randomUUID();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        bookingRequest(String(event._id), verifiedUserToken, 1, key),
      ),
    );
    const successful = responses.filter((response) =>
      [200, 201].includes(response.status),
    );

    expect(successful).toHaveLength(8);
    expect(
      new Set(successful.map((response) => response.body.booking.reference))
        .size,
    ).toBe(1);
    expect(await BookingModel.countDocuments()).toBe(1);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(7);
  });

  it("allows retrying a key after a rolled-back persistence failure", async () => {
    const event = await createEvent(3);
    const key = crypto.randomUUID();
    vi.spyOn(BookingModel, "create").mockRejectedValueOnce(
      new Error("simulated transient booking persistence failure"),
    );

    const failed = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      1,
      key,
    );
    const retry = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      1,
      key,
    );

    expect(failed.status).toBe(500);
    expect(retry.status).toBe(201);
    expect(await BookingModel.countDocuments()).toBe(1);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(2);
  });

  it("enforces the user-scoped idempotency index and fingerprints the event", async () => {
    const indexes = await BookingModel.collection.indexes();
    const scopedIndex = indexes.find(
      (index) => index.name === "booking_idempotency_scope_unique",
    );
    const firstEvent = await createEvent(3);
    const secondEvent = await createEvent(3);
    const key = crypto.randomUUID();

    const first = await bookingRequest(
      String(firstEvent._id),
      verifiedUserToken,
      1,
      key,
    );
    const reusedForOtherEvent = await bookingRequest(
      String(secondEvent._id),
      verifiedUserToken,
      1,
      key,
    );

    expect(scopedIndex?.unique).toBe(true);
    expect(scopedIndex?.key).toEqual({ userId: 1, idempotencyKey: 1 });
    expect(first.status).toBe(201);
    expect(reusedForOtherEvent.status).toBe(409);
    expect(reusedForOtherEvent.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect((await EventModel.findById(secondEvent._id))?.seatsAvailable).toBe(
      3,
    );
  });

  it("canonicalizes UUID keys and Mongo IDs for an equivalent retry", async () => {
    const event = await createEvent(4);
    const key = crypto.randomUUID();
    const first = await bookingRequest(
      String(event._id),
      verifiedUserToken,
      1,
      key,
    );
    const retry = await bookingRequest(
      String(event._id).toUpperCase(),
      verifiedUserToken,
      1,
      key.toUpperCase(),
    );

    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.booking.reference).toBe(first.body.booking.reference);
    expect(await BookingModel.countDocuments()).toBe(1);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(3);
  });
});

describe("booking concurrency", () => {
  it("allows exactly the available quantity under simultaneous competition", async () => {
    const event = await createEvent(10);
    const users = await Promise.all(
      Array.from({ length: 20 }, async (_, index) => {
        const user = await UserModel.create({
          name: `Concurrent ${index}`,
          email: `concurrent-${index}@example.test`,
          passwordHash: "test-hash",
          role: "user",
          emailVerifiedAt: NOW,
        });
        return accessToken(String(user._id));
      }),
    );
    const responses = await Promise.all(
      users.map((token) => bookingRequest(String(event._id), token, 1)),
    );
    const successCount = responses.filter(
      (response) => response.status === 201,
    ).length;
    const rejectedCount = responses.filter(
      (response) => response.status === 409,
    ).length;
    const persistedEvent = await EventModel.findById(event._id);

    expect(successCount).toBe(10);
    expect(rejectedCount).toBe(10);
    expect(persistedEvent?.seatsAvailable).toBe(0);
    expect(persistedEvent?.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(await BookingModel.countDocuments({ eventId: event._id })).toBe(10);
  });

  it("allows only one user to book the last seat", async () => {
    const event = await createEvent(1);
    const responses = await Promise.all([
      bookingRequest(String(event._id), verifiedUserToken, 1),
      bookingRequest(String(event._id), secondUserToken, 1),
    ]);

    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(1);
    expect((await EventModel.findById(event._id))?.seatsAvailable).toBe(0);
    expect(await BookingModel.countDocuments({ eventId: event._id })).toBe(1);
  });

  it("keeps multi-seat competition and booking records consistent", async () => {
    const event = await createEvent(7);
    const responses = await Promise.all([
      bookingRequest(String(event._id), verifiedUserToken, 4),
      bookingRequest(String(event._id), secondUserToken, 4),
    ]);
    const persistedEvent = await EventModel.findById(event._id);
    const bookings = await BookingModel.find({ eventId: event._id });
    const bookedQuantity = bookings.reduce(
      (total, booking) => total + booking.quantity,
      0,
    );

    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(1);
    expect(persistedEvent?.seatsAvailable).toBe(3);
    expect(bookedQuantity).toBe(4);
    expect(
      persistedEvent
        ? persistedEvent.totalSeats - persistedEvent.seatsAvailable
        : -1,
    ).toBe(bookedQuantity);
  });

  it("allows only one user to book the last two tickets", async () => {
    const event = await createEvent(2);
    const responses = await Promise.all([
      bookingRequest(String(event._id), verifiedUserToken, 2),
      bookingRequest(String(event._id), secondUserToken, 2),
    ]);
    const persistedEvent = await EventModel.findById(event._id);
    const bookings = await BookingModel.find({ eventId: event._id });
    const totalBookedQuantity = bookings.reduce(
      (total, booking) => total + booking.quantity,
      0,
    );

    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(
      responses.filter((response) => response.status === 409),
    ).toHaveLength(1);
    expect(bookings).toHaveLength(1);
    expect(bookings[0]?.quantity).toBe(2);
    expect(persistedEvent?.seatsAvailable).toBe(0);
    expect(persistedEvent?.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(totalBookedQuantity).toBe(2);
  });
});

describe("booking history", () => {
  it("returns only the current user's bookings with event details and pagination", async () => {
    const event = await createEvent(8);
    await bookingRequest(String(event._id), verifiedUserToken, 1);
    await bookingRequest(String(event._id), verifiedUserToken, 1);
    await bookingRequest(String(event._id), secondUserToken, 1);

    const response = await request(app)
      .get("/api/bookings/me?page=1&limit=1")
      .set("Authorization", `Bearer ${verifiedUserToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toHaveLength(1);
    expect(response.body.bookings[0].event).toEqual(
      expect.objectContaining({
        name: "Transaction Concert",
        code: event.code,
      }),
    );
    expect(response.body.pagination.total).toBe(2);
    expect(response.body.bookings[0]).not.toHaveProperty("userId");
    expect(response.body.bookings[0]).not.toHaveProperty("requestFingerprint");
  });

  it("returns an empty history and rejects invalid pagination", async () => {
    const empty = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${verifiedUserToken}`);
    const invalid = await request(app)
      .get("/api/bookings/me?page=0&limit=1000")
      .set("Authorization", `Bearer ${verifiedUserToken}`);

    expect(empty.status).toBe(200);
    expect(empty.body.bookings).toEqual([]);
    expect(empty.body.pagination.total).toBe(0);
    expect(invalid.status).toBe(400);
  });
});
