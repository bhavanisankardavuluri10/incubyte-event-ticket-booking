import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env.js";

describe("parseEnv", () => {
  it("parses a valid port into the typed server configuration", () => {
    expect(parseEnv({ NODE_ENV: "test", PORT: "4100" }).port).toBe(4100);
  });

  it("rejects a port outside the valid TCP range", () => {
    expect(() => parseEnv({ PORT: "70000" })).toThrow(/environment/i);
  });

  it("treats a blank placeholder secret as unconfigured", () => {
    expect(parseEnv({ JWT_ACCESS_SECRET: "" }).jwtAccessSecret).toBeUndefined();
  });

  it("rejects a configured access secret shorter than 32 characters", () => {
    expect(() => parseEnv({ JWT_ACCESS_SECRET: "too-short" })).toThrow(
      /32 characters/i,
    );
  });

  it("uses JWT_ACCESS_EXPIRES_IN as the access token lifetime", () => {
    expect(parseEnv({ JWT_ACCESS_EXPIRES_IN: "30m" }).jwtAccessTtl).toBe("30m");
  });

  it("requires MongoDB URI and JWT secret in production", () => {
    expect(() => parseEnv({ NODE_ENV: "production" })).toThrow(
      /MONGODB_URI|JWT_ACCESS_SECRET/i,
    );
  });
});
