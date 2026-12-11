import { afterEach, describe, expect, it, vi } from "vitest";
import {
  signAccessToken,
  verifyAccessToken,
} from "../../src/modules/auth/jwt.js";

const SECRET = "a-local-test-secret-that-is-at-least-32-characters";

afterEach(() => vi.useRealTimers());

describe("JWT access tokens", () => {
  it("signs and verifies the user ID and role claims", () => {
    const token = signAccessToken(
      { sub: "507f1f77bcf86cd799439011", role: "admin" },
      { secret: SECRET, expiresIn: "15m" },
    );

    expect(verifyAccessToken(token, SECRET)).toEqual(
      expect.objectContaining({
        sub: "507f1f77bcf86cd799439011",
        role: "admin",
      }),
    );
  });

  it("rejects an expired token", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T10:00:00.000Z"));
    const token = signAccessToken(
      { sub: "507f1f77bcf86cd799439011", role: "user" },
      { secret: SECRET, expiresIn: "1s" },
    );

    vi.setSystemTime(new Date("2026-12-11T10:00:02.000Z"));

    expect(() => verifyAccessToken(token, SECRET)).toThrow(/expired|jwt/i);
  });

  it("rejects a token signed with a different secret", () => {
    const token = signAccessToken(
      { sub: "507f1f77bcf86cd799439011", role: "user" },
      { secret: SECRET, expiresIn: "15m" },
    );

    expect(() =>
      verifyAccessToken(
        token,
        "wrong-secret-that-is-long-enough-for-validation",
      ),
    ).toThrow();
  });
});
