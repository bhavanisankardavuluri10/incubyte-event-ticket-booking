import { z } from "zod";

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    MONGODB_URI: z.string().optional(),
    JWT_ACCESS_SECRET: z
      .string()
      .optional()
      .transform((value) => (value === "" ? undefined : value))
      .refine((value) => value === undefined || value.length >= 32, {
        message: "must contain at least 32 characters when configured",
      }),
    JWT_ACCESS_TTL: z.string().default("15m"),
    FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
    APP_BASE_URL: z.string().url().default("http://localhost:5173"),
    EMAIL_PROVIDER: z.enum(["console", "api"]).default("console"),
    EMAIL_FROM: z.string().optional(),
    EMAIL_API_KEY: z.string().optional(),
    OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
    MAX_TICKETS_PER_BOOKING: z.coerce.number().int().positive().default(10),
  })
  .transform((environment) => ({
    nodeEnv: environment.NODE_ENV,
    port: environment.PORT,
    mongodbUri: environment.MONGODB_URI,
    jwtAccessSecret: environment.JWT_ACCESS_SECRET,
    jwtAccessTtl: environment.JWT_ACCESS_TTL,
    frontendOrigin: environment.FRONTEND_ORIGIN,
    appBaseUrl: environment.APP_BASE_URL,
    emailProvider: environment.EMAIL_PROVIDER,
    emailFrom: environment.EMAIL_FROM,
    emailApiKey: environment.EMAIL_API_KEY,
    otpTtlMinutes: environment.OTP_TTL_MINUTES,
    otpMaxAttempts: environment.OTP_MAX_ATTEMPTS,
    otpResendCooldownSeconds: environment.OTP_RESEND_COOLDOWN_SECONDS,
    maxTicketsPerBooking: environment.MAX_TICKETS_PER_BOOKING,
  }));

export type AppConfig = z.infer<typeof environmentSchema>;

export function parseEnv(
  environment: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const result = environmentSchema.safeParse(environment);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}
