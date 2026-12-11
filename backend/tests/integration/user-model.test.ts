import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserModel } from "../../src/modules/auth/user.model.js";

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
  await UserModel.init();
}, 180_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("UserModel", () => {
  it("normalizes email and stores no role when public registration role is omitted", async () => {
    const user = await UserModel.create({
      name: "Test User",
      email: "  Test.User@Example.COM  ",
      passwordHash: "$2b$12$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuu",
    });

    expect(user.email).toBe("test.user@example.com");
    expect(user.role).toBe("user");
    expect(user.toJSON()).not.toHaveProperty("passwordHash");
  });

  it("enforces unique normalized email at the database level", async () => {
    await UserModel.create({
      name: "First User",
      email: "Unique@Example.com",
      passwordHash: "$2b$12$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuu",
    });

    await expect(
      UserModel.create({
        name: "Second User",
        email: " unique@example.com ",
        passwordHash: "$2b$12$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuu",
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
