import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../../errors/app-error.js";
import { AuthService } from "./auth.service.js";
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "./auth.schemas.js";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const input = registerSchema.parse(request.body);
      const result = await this.authService.register(input);
      response.status(201).json(result);
    } catch (error) {
      this.handle(error, next);
    }
  };

  verifyEmail = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const input = verifyEmailSchema.parse(request.body);
      const result = await this.authService.verifyEmail(
        input.email,
        input.code,
      );
      response.status(200).json(result);
    } catch (error) {
      this.handle(error, next);
    }
  };

  resendVerification = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const input = resendVerificationSchema.parse(request.body);
      const result = await this.authService.resendVerification(input.email);
      response.status(200).json(result);
    } catch (error) {
      this.handle(error, next);
    }
  };

  login = async (request: Request, response: Response, next: NextFunction) => {
    try {
      const input = loginSchema.parse(request.body);
      const result = await this.authService.login(input);
      response.status(200).json(result);
    } catch (error) {
      this.handle(error, next);
    }
  };

  me = (_request: Request, response: Response) => {
    response.status(200).json({ user: response.locals.user });
  };

  private handle(error: unknown, next: NextFunction): void {
    if (error instanceof ZodError) {
      const firstIssue = error.issues[0];
      const field = firstIssue?.path.join(".");
      const detail = firstIssue
        ? field
          ? `${field}: ${firstIssue.message}`
          : firstIssue.message
        : "The request payload is invalid.";
      next(new AppError(400, "VALIDATION_ERROR", detail));
      return;
    }
    next(error);
  }
}
