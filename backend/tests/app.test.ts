import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("GET /health", () => {
  it("returns a healthy status without starting a network listener", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("API errors", () => {
  it("returns a request ID in JSON 404 responses", async () => {
    const response = await request(app).get("/missing");

    expect(response.status).toBe(404);
    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.body.error).toEqual({
      code: "NOT_FOUND",
      message: "The requested resource was not found.",
      requestId: response.headers["x-request-id"],
    });
  });

  it("returns a request ID in JSON errors for malformed request bodies", async () => {
    const response = await request(app)
      .post("/health")
      .set("Content-Type", "application/json")
      .send("{malformed");

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      code: "INVALID_JSON",
      message: "The request body contains invalid JSON.",
      requestId: response.headers["x-request-id"],
    });
  });
});
