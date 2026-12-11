import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import type { UserRole } from "../modules/auth/user.model.js";

export function requireRoles(...allowedRoles: UserRole[]) {
  return (_request: Request, response: Response, next: NextFunction) => {
    const role = response.locals.user?.role as UserRole | undefined;
    if (!role || !allowedRoles.includes(role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action.",
        ),
      );
      return;
    }
    next();
  };
}
