import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/app-error.js";

export function requireVerifiedEmail(
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  const emailVerifiedAt = response.locals.emailVerifiedAt as
    string | null | undefined;

  if (!emailVerifiedAt) {
    next(
      new AppError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Email verification is required before booking.",
      ),
    );
    return;
  }

  next();
}
