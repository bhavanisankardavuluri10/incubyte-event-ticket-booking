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
    JWT_ACCESS_TTL: z.string().optional(),
    JWT_ACCESS_EXPIRES_IN: z.string().optional(),
    FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
    EMAIL_PROVIDER: z.enum(["console", "gmail"]).default("console"),
    SMTP_HOST: z.string().default("smtp.gmail.com"),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(465),
    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    SMTP_USER: z
      .string()
      .optional()
      .transform((value) => (value === "" ? undefined : value)),
    SMTP_APP_PASSWORD: z
      .string()
      .optional()
      .transform((value) => (value === "" ? undefined : value)),
    EMAIL_FROM: z
      .string()
      .optional()
      .transform((value) => (value === "" ? undefined : value)),
    OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
  })
  .superRefine((environment, context) => {
    if (environment.NODE_ENV === "production") {
      if (!environment.MONGODB_URI) {
        context.addIssue({
          code: "custom",
          path: ["MONGODB_URI"],
          message: "is required in production",
        });
      }
      if (!environment.JWT_ACCESS_SECRET) {
        context.addIssue({
          code: "custom",
          path: ["JWT_ACCESS_SECRET"],
          message: "is required in production",
        });
      }
    }
    if (environment.EMAIL_PROVIDER === "gmail") {
      if (!environment.SMTP_USER) {
        context.addIssue({
          code: "custom",
          path: ["SMTP_USER"],
          message: "is required when EMAIL_PROVIDER is gmail",
        });
      }
      if (!environment.SMTP_APP_PASSWORD) {
        context.addIssue({
          code: "custom",
          path: ["SMTP_APP_PASSWORD"],
          message: "is required when EMAIL_PROVIDER is gmail",
        });
      }
      if (!environment.EMAIL_FROM) {
        context.addIssue({
          code: "custom",
          path: ["EMAIL_FROM"],
          message: "is required when EMAIL_PROVIDER is gmail",
        });
      }
    }
  })
  .transform((environment) => ({
    nodeEnv: environment.NODE_ENV,
    port: environment.PORT,
    mongodbUri: environment.MONGODB_URI,
    jwtAccessSecret: environment.JWT_ACCESS_SECRET,
    jwtAccessTtl:
      environment.JWT_ACCESS_EXPIRES_IN ?? environment.JWT_ACCESS_TTL ?? "15m",
    frontendOrigin: environment.FRONTEND_ORIGIN,
    emailProvider: environment.EMAIL_PROVIDER,
    smtpHost: environment.SMTP_HOST,
    smtpPort: environment.SMTP_PORT,
    smtpSecure: environment.SMTP_SECURE,
    smtpUser: environment.SMTP_USER,
    smtpAppPassword: environment.SMTP_APP_PASSWORD,
    emailFrom: environment.EMAIL_FROM,
    otpTtlMinutes: environment.OTP_TTL_MINUTES,
    otpMaxAttempts: environment.OTP_MAX_ATTEMPTS,
    otpResendCooldownSeconds: environment.OTP_RESEND_COOLDOWN_SECONDS,
  }));

export type AppConfig = Omit<
  z.infer<typeof environmentSchema>,
  | "smtpHost"
  | "smtpPort"
  | "smtpSecure"
  | "smtpUser"
  | "smtpAppPassword"
  | "emailFrom"
> & {
  smtpHost?: string | undefined;
  smtpPort?: number | undefined;
  smtpSecure?: boolean | undefined;
  smtpUser?: string | undefined;
  smtpAppPassword?: string | undefined;
  emailFrom?: string | undefined;
};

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
