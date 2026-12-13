import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { InMemoryEmailAdapter } from "../../src/modules/auth/email.service.js";

let mongoServer: MongoMemoryServer;
const mailer = new InMemoryEmailAdapter();
let now = new Date("2026-12-11T10:00:00.000Z");

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
}, 180_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

const app = createApp({
  config: {
    nodeEnv: "test",
    port: 4000,
    mongodbUri: undefined,
    jwtAccessSecret: "test-access-secret-that-is-at-least-32-characters-long",
    jwtAccessTtl: "15m",
    frontendOrigin: "http://localhost:5173",
    emailProvider: "console",
    otpTtlMinutes: 10,
    otpMaxAttempts: 5,
    otpResendCooldownSeconds: 60,
  },
  clock: { now: () => new Date(now) },
  mailer,
});

describe("authentication API", () => {
  it("registers a user as user even when role is supplied in public input", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "  Test.User@Example.COM  ",
      password: "StrongPass123!",
      role: "admin",
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual(
      expect.objectContaining({
        name: "Test User",
        email: "test.user@example.com",
        role: "user",
      }),
    );
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(response.body).not.toHaveProperty("otp");
  });

  it("rejects duplicate normalized email and weak passwords", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Duplicate User",
      email: "duplicate@example.com",
      password: "StrongPass123!",
    });

    const pendingResume = await request(app).post("/api/auth/register").send({
      name: "Duplicate Again",
      email: " DUPLICATE@EXAMPLE.COM ",
      password: "AnotherStrong123!",
    });
    expect(pendingResume.status).toBe(201);
    expect(pendingResume.body.verificationResumed).toBe(true);

    const code = mailer.takeLastVerificationMessage(
      "duplicate@example.com",
    )?.code;
    await request(app).post("/api/auth/verify-email").send({
      email: "duplicate@example.com",
      code,
    });

    const duplicate = await request(app).post("/api/auth/register").send({
      name: "Duplicate Again",
      email: " DUPLICATE@EXAMPLE.COM ",
      password: "AnotherStrong123!",
    });
    const weak = await request(app).post("/api/auth/register").send({
      name: "Weak User",
      email: "weak@example.com",
      password: "123",
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
    expect(weak.status).toBe(400);
  });

  it("does not login an unverified account and verifies with the mailed OTP", async () => {
    const registration = await request(app).post("/api/auth/register").send({
      name: "OTP User",
      email: "otp@example.com",
      password: "StrongPass123!",
    });
    expect(registration.status).toBe(201);

    const unverified = await request(app).post("/api/auth/login").send({
      email: "otp@example.com",
      password: "StrongPass123!",
    });
    expect(unverified.status).toBe(403);

    const message = mailer.takeLastVerificationMessage("otp@example.com");
    expect(message).toBeDefined();

    const wrong = await request(app).post("/api/auth/verify-email").send({
      email: "otp@example.com",
      code: "000000",
    });
    expect(wrong.status).toBe(422);

    const verified = await request(app).post("/api/auth/verify-email").send({
      email: "otp@example.com",
      code: message?.code,
    });
    expect(verified.status).toBe(200);

    const login = await request(app).post("/api/auth/login").send({
      email: "otp@example.com",
      password: "StrongPass123!",
    });
    expect(login.status).toBe(200);
    expect(login.body.accessToken).toEqual(expect.any(String));

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("otp@example.com");
  });

  it("rejects OTP resend inside cooldown and allows it after cooldown", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Cooldown User",
      email: "cooldown@example.com",
      password: "StrongPass123!",
    });

    const immediate = await request(app)
      .post("/api/auth/resend-verification")
      .send({ email: "cooldown@example.com" });
    expect(immediate.status).toBe(429);

    now = new Date("2026-12-11T10:01:01.000Z");
    const afterCooldown = await request(app)
      .post("/api/auth/resend-verification")
      .send({ email: "cooldown@example.com" });
    expect(afterCooldown.status).toBe(200);
    now = new Date("2026-12-11T10:00:00.000Z");
  });

  it("expires OTP codes and blocks verification after the attempt limit", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Expired User",
      email: "expired@example.com",
      password: "StrongPass123!",
    });

    const expiredMessage = mailer.takeLastVerificationMessage(
      "expired@example.com",
    );
    now = new Date("2026-12-11T10:11:00.000Z");
    const expired = await request(app).post("/api/auth/verify-email").send({
      email: "expired@example.com",
      code: expiredMessage?.code,
    });
    expect(expired.status).toBe(422);
    expect(expired.body.error.code).toBe("OTP_EXPIRED");
    now = new Date("2026-12-11T10:00:00.000Z");

    await request(app).post("/api/auth/register").send({
      name: "Attempts User",
      email: "attempts@example.com",
      password: "StrongPass123!",
    });

    let blocked;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      blocked = await request(app).post("/api/auth/verify-email").send({
        email: "attempts@example.com",
        code: "000000",
      });
    }

    expect(blocked?.status).toBe(422);
    expect(blocked?.body.error.code).toBe("OTP_MAX_ATTEMPTS_REACHED");
  });

  it("rejects missing and malformed bearer tokens", async () => {
    const missing = await request(app).get("/api/auth/me");
    const malformed = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-jwt");

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
  });

  it("returns the same generic login error for unknown users and wrong passwords", async () => {
    const unknown = await request(app).post("/api/auth/login").send({
      email: "missing@example.com",
      password: "StrongPass123!",
    });
    const wrong = await request(app).post("/api/auth/login").send({
      email: "otp@example.com",
      password: "WrongPassword123!",
    });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});
