import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

const OTP_BCRYPT_COST = 10;

type RandomSource = () => number;

export function generateOtp(random?: RandomSource): string {
  if (random === undefined) {
    return String(randomInt(100_000, 1_000_000));
  }

  if (random === Math.random) {
    throw new Error("Cryptographically insecure random source is not allowed.");
  }

  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new Error(
      "Random source must return a value from 0 inclusive to 1 exclusive.",
    );
  }

  return String(Math.floor(value * 900_000) + 100_000).padStart(6, "0");
}

export async function hashOtp(code: string): Promise<string> {
  return bcrypt.hash(code, OTP_BCRYPT_COST);
}

export async function verifyOtp(
  code: string,
  codeHash: string,
): Promise<boolean> {
  return bcrypt.compare(code, codeHash);
}
