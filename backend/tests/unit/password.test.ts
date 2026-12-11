import { describe, expect, it } from "vitest";
import {
  hashPassword,
  verifyPassword,
} from "../../src/modules/auth/password.js";

describe("password hashing", () => {
  it("stores a bcrypt hash that verifies only the matching password", async () => {
    const hash = await hashPassword("StrongPass123!");

    expect(hash).not.toBe("StrongPass123!");
    expect(hash).toMatch(/^\$2/);
    await expect(verifyPassword("StrongPass123!", hash)).resolves.toBe(true);
    await expect(verifyPassword("WrongPass123!", hash)).resolves.toBe(false);
  });
});
