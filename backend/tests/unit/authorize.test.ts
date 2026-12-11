import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { requireRoles } from "../../src/middleware/authorize.js";

describe("requireRoles", () => {
  it("allows an admin to continue", () => {
    const nextMock = vi.fn();
    const next = nextMock as unknown as NextFunction;
    const response = {
      locals: { user: { role: "admin" } },
    } as unknown as Response;

    requireRoles("admin")({} as Request, response, next);

    expect(nextMock).toHaveBeenCalledWith();
  });

  it("forbids a user from an admin-only action", () => {
    const nextMock = vi.fn();
    const next = nextMock as unknown as NextFunction;
    const response = {
      locals: { user: { role: "user" } },
    } as unknown as Response;

    requireRoles("admin")({} as Request, response, next);

    expect(nextMock).toHaveBeenCalledOnce();
    expect(nextMock.mock.calls[0]?.[0]).toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });
});
