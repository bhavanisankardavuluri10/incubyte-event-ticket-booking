import { describe, expect, it } from "vitest";
import { generateOtp, hashOtp, verifyOtp } from "../../src/modules/auth/otp.js";

describe("email OTP", () => {
  it("generates a six-digit code and verifies only the matching code", async () => {
    const code = generateOtp(() => 0.123456);
    const hash = await hashOtp(code);

    expect(code).toMatch(/^\d{6}$/);
    await expect(verifyOtp(code, hash)).resolves.toBe(true);
    await expect(verifyOtp("000000", hash)).resolves.toBe(false);
  });

  it("generates distinct six-digit codes across random requests", () => {
    const first = generateOtp(() => 0.1);
    const second = generateOtp(() => 0.9);

    expect(first).not.toBe(second);
  });
});
