import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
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
import { signAccessToken } from "../../src/modules/auth/jwt.js";
import { UserModel } from "../../src/modules/auth/user.model.js";

const MONGO_BINARY_VERSION = "7.0.14";
const JWT_SECRET = "milestone-two-test-secret-that-exceeds-32-characters";
const FUTURE_START = "2030-07-12T18:00:00.000Z";
const FUTURE_END = "2030-07-12T21:00:00.000Z";

let mongoServer: MongoMemoryServer;
let adminToken: string;
let userToken: string;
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
  clock: { now: () => new Date("2026-12-11T10:00:00.000Z") },
});

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: MONGO_BINARY_VERSION },
  });
  await mongoose.connect(mongoServer.getUri());
  await UserModel.init();
  await EventModel.init();
}, 180_000);

beforeEach(async () => {
  await EventModel.deleteMany({});
  await UserModel.deleteMany({});

  const admin = await UserModel.create({
    name: "Event Admin",
    email: "event-admin@example.test",
    passwordHash: "test-hash",
    role: "admin",
    emailVerifiedAt: new Date(),
  });
  const user = await UserModel.create({
    name: "Event User",
    email: "event-user@example.test",
    passwordHash: "test-hash",
    role: "user",
    emailVerifiedAt: new Date(),
  });

  adminToken = signAccessToken(
    { sub: String(admin._id), role: "admin" },
    { secret: JWT_SECRET, expiresIn: "15m" },
  );
  userToken = signAccessToken(
    { sub: String(user._id), role: "user" },
    { secret: JWT_SECRET, expiresIn: "15m" },
  );
});

afterEach(async () => {
  await EventModel.deleteMany({});
  await UserModel.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

function eventInput(overrides: Record<string, unknown> = {}) {
  return {
    code: "EVT-2030-01",
    name: "Summer Live",
    description: "An evening of live music.",
    category: "Concerts",
    venue: "City Arena",
    city: "Bengaluru",
    startsAt: FUTURE_START,
    endsAt: FUTURE_END,
    priceMinor: 125000,
    totalSeats: 120,
    ...overrides,
  };
}

function createEvent(overrides: Record<string, unknown> = {}) {
  return request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send(eventInput(overrides));
}

describe("event creation", () => {
  it("creates a published event with normalized code and consistent inventory", async () => {
    const response = await createEvent({ code: "  evt-2030-01 " });

    expect(response.status).toBe(201);
    expect(response.body.event).toEqual(
      expect.objectContaining({
        code: "EVT-2030-01",
        name: "Summer Live",
        priceMinor: 125000,
        totalSeats: 120,
        seatsAvailable: 120,
        status: "published",
      }),
    );
    expect(response.body.event).not.toHaveProperty("_id");
    expect(response.body.event).not.toHaveProperty("__v");
  });

  it("requires admin authorization", async () => {
    const anonymous = await request(app).post("/api/events").send(eventInput());
    const customer = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(eventInput());

    expect(anonymous.status).toBe(401);
    expect(customer.status).toBe(403);
  });

  it("rejects duplicate event codes case-insensitively", async () => {
    await createEvent();
    const duplicate = await createEvent({ code: "evt-2030-01" });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("EVENT_CODE_ALREADY_EXISTS");
  });

  it.each([
    ["missing event name", { name: undefined }],
    ["negative price", { priceMinor: -1 }],
    ["fractional price", { priceMinor: 1.5 }],
    ["zero seats", { totalSeats: 0 }],
    ["fractional seats", { totalSeats: 1.5 }],
    ["malformed start date", { startsAt: "not-a-date" }],
    ["event starting in the past", { startsAt: "2020-01-01T00:00:00.000Z" }],
    ["end before start", { endsAt: "2030-07-12T17:00:00.000Z" }],
  ])("rejects %s", async (_label, overrides) => {
    const response = await createEvent(overrides);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("public event listing and search", () => {
  it("returns a public event detail and hides soft-deleted events", async () => {
    const created = await createEvent();
    const detail = await request(app).get(
      `/api/events/${created.body.event.id}`,
    );
    const deleted = await request(app)
      .delete(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const hidden = await request(app).get(
      `/api/events/${created.body.event.id}`,
    );

    expect(detail.status).toBe(200);
    expect(detail.body.event.code).toBe("EVT-2030-01");
    expect(deleted.status).toBe(200);
    expect(hidden.status).toBe(404);
  });

  it("returns an empty paginated event list", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      events: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it("paginates and sorts events without exposing persistence fields", async () => {
    await createEvent({ code: "EVT-A", name: "Alpha", priceMinor: 5000 });
    await createEvent({ code: "EVT-B", name: "Beta", priceMinor: 3000 });
    await createEvent({ code: "EVT-C", name: "Gamma", priceMinor: 1000 });

    const response = await request(app).get(
      "/api/events?page=2&limit=1&sortBy=priceMinor&sortOrder=asc",
    );

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].name).toBe("Beta");
    expect(response.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
    });
    expect(response.body.events[0]).not.toHaveProperty("_id");
    expect(response.body.events[0]).not.toHaveProperty("__v");
  });

  it("searches event names and venue and handles no matches", async () => {
    await createEvent({ code: "EVT-JAZZ", name: "Jazz by Night" });
    await createEvent({
      code: "EVT-PLAY",
      name: "Stage Evening",
      category: "Theatre",
      venue: "Grand Playhouse",
    });

    const title = await request(app).get("/api/events/search?q=jAzZ");
    const venue = await request(app).get("/api/events/search?q=Playhouse");
    const missing = await request(app).get("/api/events/search?q=unlisted");

    expect(title.body.events).toHaveLength(1);
    expect(title.body.events[0].code).toBe("EVT-JAZZ");
    expect(venue.body.events).toHaveLength(1);
    expect(missing.status).toBe(200);
    expect(missing.body.events).toEqual([]);
  });

  it("searches category and city filters together", async () => {
    await createEvent({
      code: "EVT-1",
      category: "Concerts",
      city: "Bengaluru",
    });
    await createEvent({
      code: "EVT-2",
      category: "Theatre",
      city: "Bengaluru",
    });
    await createEvent({ code: "EVT-3", category: "Concerts", city: "Mysuru" });

    const response = await request(app).get(
      "/api/events/search?category=concerts&city=bengaluru",
    );

    expect(response.status).toBe(200);
    expect(
      response.body.events.map((event: { code: string }) => event.code),
    ).toEqual(["EVT-1"]);
  });

  it("excludes drafts, cancelled, and soft-deleted events from public results", async () => {
    await createEvent({ code: "EVT-DRAFT", status: "draft" });
    await createEvent({ code: "EVT-CANCELLED", status: "cancelled" });
    const deleted = await createEvent({ code: "EVT-DELETED" });
    await EventModel.updateOne(
      { _id: deleted.body.event.id },
      { $set: { deletedAt: new Date() } },
    );

    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual([]);
  });

  it.each([
    "page=0",
    "limit=1000",
    "sortBy=__proto__",
    "q[$ne]=x",
    "q=" + "a".repeat(101),
    "page=1001",
  ])("rejects unsafe or invalid search/list query %s", async (query) => {
    const response = await request(app).get(`/api/events/search?${query}`);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("event updates", () => {
  it("updates editable fields with an optimistic version", async () => {
    const created = await createEvent();
    const response = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Live", priceMinor: 150000, version: 0 });

    expect(response.status).toBe(200);
    expect(response.body.event.name).toBe("Updated Live");
    expect(response.body.event.priceMinor).toBe(150000);
    expect(response.body.event.version).toBe(1);
  });

  it("rejects unauthorized updates and invalid IDs", async () => {
    const created = await createEvent();
    const unauthorized = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Nope", version: 0 });
    const invalidId = await request(app)
      .put("/api/events/not-an-object-id")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Nope", version: 0 });

    expect(unauthorized.status).toBe(403);
    expect(invalidId.status).toBe(400);
  });

  it("returns 404 for absent events and rejects inventory mass assignment", async () => {
    const absent = await request(app)
      .put("/api/events/507f1f77bcf86cd799439011")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "No event", version: 0 });
    const created = await createEvent();
    const inventory = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seatsAvailable: 0, version: 0 });

    expect(absent.status).toBe(404);
    expect(inventory.status).toBe(400);
  });

  it("detects stale versions and duplicate event codes", async () => {
    const first = await createEvent();
    const second = await createEvent({ code: "EVT-SECOND" });
    const fresh = await request(app)
      .put(`/api/events/${first.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Current update", version: 0 });
    expect(fresh.status).toBe(200);
    const stale = await request(app)
      .put(`/api/events/${first.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Stale update", version: 0 });
    const duplicate = await request(app)
      .put(`/api/events/${second.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: first.body.event.code, version: 0 });

    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("EVENT_VERSION_CONFLICT");
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("EVENT_CODE_ALREADY_EXISTS");
  });

  it("rejects capacity reductions below seats already sold", async () => {
    const created = await createEvent({ totalSeats: 10 });
    const eventId = created.body.event.id as string;
    await EventModel.updateOne(
      { _id: eventId },
      { $set: { seatsAvailable: 4 } },
    );

    const response = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalSeats: 5, version: 0 });
    const persisted = await EventModel.findById(eventId);

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("CAPACITY_BELOW_SOLD");
    expect(persisted?.totalSeats).toBe(10);
    expect(persisted?.seatsAvailable).toBe(4);
  });
});

describe("event deletion and inventory additions", () => {
  it("soft deletes an event and removes it from public results", async () => {
    const created = await createEvent();
    const deleted = await request(app)
      .delete(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const publicList = await request(app).get("/api/events");

    expect(deleted.status).toBe(200);
    expect(deleted.body.event.deletedAt).toEqual(expect.any(String));
    expect(publicList.body.events).toEqual([]);
  });

  it("returns 404 for deleting an absent event and forbids customers", async () => {
    const absent = await request(app)
      .delete("/api/events/507f1f77bcf86cd799439011")
      .set("Authorization", `Bearer ${adminToken}`);
    const created = await createEvent();
    const unauthorized = await request(app)
      .delete(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(absent.status).toBe(404);
    expect(unauthorized.status).toBe(403);
  });

  it("adds seats atomically and rejects invalid quantities", async () => {
    const created = await createEvent({ totalSeats: 5 });
    const added = await request(app)
      .post(`/api/events/${created.body.event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 4 });
    const invalid = await request(app)
      .post(`/api/events/${created.body.event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 0 });

    expect(added.status).toBe(200);
    expect(added.body.inventory).toEqual({ totalSeats: 9, seatsAvailable: 9 });
    expect(invalid.status).toBe(400);
  });

  it("rejects unauthorized and missing-event inventory additions", async () => {
    const created = await createEvent();
    const unauthorized = await request(app)
      .post(`/api/events/${created.body.event.id}/add-seats`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ seats: 2 });
    const absent = await request(app)
      .post("/api/events/507f1f77bcf86cd799439011/add-seats")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 2 });

    expect(unauthorized.status).toBe(403);
    expect(absent.status).toBe(404);
  });

  it("does not lose inventory during concurrent additions", async () => {
    const created = await createEvent({ totalSeats: 10 });
    const eventId = created.body.event.id;
    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ seats: 3 }),
      ),
    );
    const persisted = await EventModel.findById(eventId).lean();

    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(persisted?.totalSeats).toBe(40);
    expect(persisted?.seatsAvailable).toBe(40);
  });
});

describe("admin event management", () => {
  it("provides admins a management list that includes drafts and cancelled events", async () => {
    await createEvent({ code: "EVT-PUBLISHED" });
    await createEvent({ code: "EVT-DRAFT", status: "draft" });
    await createEvent({ code: "EVT-CANCELLED", status: "cancelled" });
    const deleted = await createEvent({ code: "EVT-DELETED" });
    await EventModel.updateOne(
      { _id: deleted.body.event.id },
      { $set: { deletedAt: new Date() } },
    );

    const anonymous = await request(app).get("/api/events/admin");
    const customer = await request(app)
      .get("/api/events/admin")
      .set("Authorization", `Bearer ${userToken}`);
    const admin = await request(app)
      .get("/api/events/admin")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(anonymous.status).toBe(401);
    expect(customer.status).toBe(403);
    expect(admin.status).toBe(200);
    expect(
      admin.body.events.map((event: { code: string }) => event.code).sort(),
    ).toEqual(["EVT-CANCELLED", "EVT-DRAFT", "EVT-PUBLISHED"]);
  });
});
