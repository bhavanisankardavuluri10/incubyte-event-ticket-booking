import { Types } from "mongoose";
import { AppError } from "../../errors/app-error.js";
import type { AppConfig } from "../../config/env.js";
import type { Clock } from "../../clock/clock.js";
import { EmailOtpModel } from "./email-otp.model.js";
import type { EmailService } from "./email.service.js";
import { signAccessToken } from "./jwt.js";
import { generateOtp, hashOtp, verifyOtp } from "./otp.js";
import { hashPassword, verifyPassword } from "./password.js";
import { UserRepository } from "./user.repository.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

export class AuthService {
  constructor(
    private readonly config: AppConfig,
    private readonly clock: Clock,
    private readonly emailService: EmailService,
    private readonly users = new UserRepository(),
  ) {}

  async register(input: RegisterInput): Promise<{
    user: {
      id: string;
      name: string;
      email: string;
      role: "user";
      emailVerifiedAt: null;
    };
    verificationResumed?: boolean;
  }> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      if (existing.emailVerifiedAt !== null) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_EXISTS",
          "An account with this email already exists. Please sign in.",
        );
      }

      await this.issueVerificationOtpIfAllowed(
        String(existing._id),
        existing.email,
      );

      return {
        user: {
          id: String(existing._id),
          name: existing.name,
          email: existing.email,
          role: "user",
          emailVerifiedAt: null,
        },
        verificationResumed: true,
      };
    }

    const passwordHash = await hashPassword(input.password);

    let user;
    try {
      user = await this.users.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: "user",
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_EXISTS",
          "An account with this email already exists.",
        );
      }
      throw error;
    }

    await this.issueVerificationOtp(String(user._id));

    return {
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: "user",
        emailVerifiedAt: null,
      },
    };
  }

  async verifyEmail(email: string, code: string): Promise<{ verified: true }> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new AppError(
        422,
        "OTP_INVALID",
        "The verification code is invalid or expired.",
      );
    }

    const otp = await EmailOtpModel.findOne({
      userId: new Types.ObjectId(String(user._id)),
      consumedAt: null,
    })
      .select("+codeHash")
      .sort({ createdAt: -1 });

    if (!otp) {
      throw new AppError(
        422,
        "OTP_INVALID",
        "The verification code is invalid or expired.",
      );
    }

    const now = this.clock.now();
    if (otp.expiresAt <= now) {
      throw new AppError(
        422,
        "OTP_EXPIRED",
        "The verification code has expired.",
      );
    }
    if (otp.attempts >= this.config.otpMaxAttempts) {
      throw new AppError(
        422,
        "OTP_MAX_ATTEMPTS_REACHED",
        "Too many verification attempts.",
      );
    }

    const codeMatches = await verifyOtp(code, otp.codeHash);
    if (!codeMatches) {
      otp.attempts += 1;
      await otp.save();
      if (otp.attempts >= this.config.otpMaxAttempts) {
        throw new AppError(
          422,
          "OTP_MAX_ATTEMPTS_REACHED",
          "Too many verification attempts.",
        );
      }
      throw new AppError(
        422,
        "OTP_INVALID",
        "The verification code is invalid or expired.",
      );
    }

    otp.consumedAt = now;
    await otp.save();
    await this.users.markEmailVerified(String(user._id), now);

    return { verified: true };
  }

  async resendVerification(email: string): Promise<{ sent: true }> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      return { sent: true };
    }

    const latest = await EmailOtpModel.findOne({
      userId: new Types.ObjectId(String(user._id)),
    }).sort({ createdAt: -1 });

    const now = this.clock.now();
    if (
      latest &&
      now.getTime() - latest.createdAt.getTime() <
        this.config.otpResendCooldownSeconds * 1000
    ) {
      throw new AppError(
        429,
        "OTP_RESEND_COOLDOWN",
        "Please wait before requesting another code.",
      );
    }

    await this.issueVerificationOtp(String(user._id), email);
    return { sent: true };
  }

  async login(input: LoginInput): Promise<{
    accessToken: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: "user" | "admin" | "staff";
    };
  }> {
    const user = await this.users.findByEmail(input.email);
    if (!user) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Email or password is incorrect.",
      );
    }

    const passwordMatches = await verifyPassword(
      input.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Email or password is incorrect.",
      );
    }

    if (user.emailVerifiedAt === null) {
      await this.issueVerificationOtpIfAllowed(String(user._id), user.email);
      throw new AppError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Your email isn't verified yet. We've directed you to complete verification.",
      );
    }

    if (!this.config.jwtAccessSecret) {
      throw new AppError(
        503,
        "AUTH_UNAVAILABLE",
        "Authentication is not configured.",
      );
    }

    const accessToken = signAccessToken(
      { sub: String(user._id), role: user.role },
      {
        secret: this.config.jwtAccessSecret,
        expiresIn: this.config.jwtAccessTtl,
      },
    );

    return {
      accessToken,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async getUserById(id: string) {
    return this.users.findById(id);
  }

  private async issueVerificationOtpIfAllowed(
    userId: string,
    email: string,
  ): Promise<void> {
    const latest = await EmailOtpModel.findOne({
      userId: new Types.ObjectId(userId),
    }).sort({ createdAt: -1 });

    const now = this.clock.now();
    if (
      latest &&
      now.getTime() - latest.createdAt.getTime() <
        this.config.otpResendCooldownSeconds * 1000
    ) {
      return;
    }

    try {
      await this.issueVerificationOtp(userId, email);
    } catch {
      // Keep the pending account recoverable on /verify-email even if email delivery fails.
    }
  }

  private async issueVerificationOtp(
    userId: string,
    email?: string,
  ): Promise<void> {
    const user = email
      ? await this.users.findByEmail(email)
      : await this.users.findById(userId);
    if (!user) {
      return;
    }

    await EmailOtpModel.updateMany(
      { userId: new Types.ObjectId(userId), consumedAt: null },
      { $set: { consumedAt: this.clock.now() } },
    );

    const code = generateOtp();
    const codeHash = await hashOtp(code);
    const now = this.clock.now();

    await EmailOtpModel.create({
      userId: new Types.ObjectId(userId),
      codeHash,
      expiresAt: new Date(now.getTime() + this.config.otpTtlMinutes * 60_000),
      attempts: 0,
      consumedAt: null,
      createdAt: now,
    });

    await this.emailService.sendVerificationEmail({
      to: user.email,
      code,
    });
  }
}
