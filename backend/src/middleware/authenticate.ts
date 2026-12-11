import type { NextFunction, Request, Response } from "express";
import type { AppConfig } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../modules/auth/jwt.js";
import { UserRepository } from "../modules/auth/user.repository.js";

export function authenticate(config: AppConfig) {
  return async (request: Request, response: Response, next: NextFunction) => {
    const authorization = request.header("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }

    if (!config.jwtAccessSecret) {
      next(
        new AppError(
          503,
          "AUTH_UNAVAILABLE",
          "Authentication is not configured.",
        ),
      );
      return;
    }

    try {
      const claims = verifyAccessToken(
        authorization.slice("Bearer ".length),
        config.jwtAccessSecret,
      );
      const user = await new UserRepository().findById(claims.sub);
      if (!user) {
        next(
          new AppError(401, "UNAUTHENTICATED", "Authentication is required."),
        );
        return;
      }

      response.locals.user = {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      };
      response.locals.emailVerifiedAt =
        user.emailVerifiedAt?.toISOString() ?? null;
      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
        return;
      }
      next(
        new AppError(
          401,
          "INVALID_ACCESS_TOKEN",
          "The access token is invalid or expired.",
        ),
      );
    }
  };
}
