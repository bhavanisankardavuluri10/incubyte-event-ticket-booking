import type { AppConfig } from "../../config/env.js";
import {
  renderBookingConfirmationEmail,
  renderCancellationConfirmationEmail,
  renderOtpEmail,
  type BookingConfirmationEmail,
  type CancellationConfirmationEmail,
} from "./email.templates.js";

export type VerificationEmail = {
  to: string;
  code: string;
};

export interface EmailService {
  sendVerificationEmail(email: VerificationEmail): Promise<void>;
  sendBookingConfirmationEmail?(email: BookingConfirmationEmail): Promise<void>;
  sendCancellationConfirmationEmail?(
    email: CancellationConfirmationEmail,
  ): Promise<void>;
}

export class InMemoryEmailAdapter implements EmailService {
  private readonly verificationMessages: VerificationEmail[] = [];
  private readonly bookingMessages: BookingConfirmationEmail[] = [];
  private readonly cancellationMessages: CancellationConfirmationEmail[] = [];

  async sendVerificationEmail(message: VerificationEmail): Promise<void> {
    this.verificationMessages.push({ ...message });
  }

  async sendBookingConfirmationEmail(
    message: BookingConfirmationEmail,
  ): Promise<void> {
    this.bookingMessages.push({ ...message });
  }

  async sendCancellationConfirmationEmail(
    message: CancellationConfirmationEmail,
  ): Promise<void> {
    this.cancellationMessages.push({ ...message });
  }

  takeLastVerificationMessage(email: string): VerificationEmail | undefined {
    for (
      let index = this.verificationMessages.length - 1;
      index >= 0;
      index -= 1
    ) {
      const message = this.verificationMessages[index];
      if (message?.to === email) {
        return message;
      }
    }
    return undefined;
  }

  getBookingMessages(): BookingConfirmationEmail[] {
    return [...this.bookingMessages];
  }

  getCancellationMessages(): CancellationConfirmationEmail[] {
    return [...this.cancellationMessages];
  }
}

export class DevelopmentEmailAdapter extends InMemoryEmailAdapter {}

export type ResendAdapterOptions = {
  apiKey: string;
  from: string;
  maxRetries?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  logger?: (event: {
    level: "info" | "warn" | "error";
    message: string;
    attempt?: number;
    status?: number;
  }) => void;
};

const PERMANENT_CLIENT_ERRORS = new Set([400, 401, 403, 404, 422]);

export class ResendEmailAdapter implements EmailService {
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly logger: NonNullable<ResendAdapterOptions["logger"]>;

  constructor(private readonly options: ResendAdapterOptions) {
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 150;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.logger =
      options.logger ??
      ((entry) => {
        if (entry.level === "error") {
          console.error(JSON.stringify(entry));
        }
      });
  }

  async sendVerificationEmail(email: VerificationEmail): Promise<void> {
    const rendered = renderOtpEmail(email.code);
    await this.sendWithRetry({
      to: email.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
  }

  async sendBookingConfirmationEmail(
    email: BookingConfirmationEmail,
  ): Promise<void> {
    const rendered = renderBookingConfirmationEmail(email);
    await this.sendWithRetry({
      to: email.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
  }

  async sendCancellationConfirmationEmail(
    email: CancellationConfirmationEmail,
  ): Promise<void> {
    const rendered = renderCancellationConfirmationEmail(email);
    await this.sendWithRetry({
      to: email.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
  }

  private async sendWithRetry(payload: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<void> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response = await this.fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.options.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: this.options.from,
            to: [payload.to],
            subject: payload.subject,
            html: payload.html,
            text: payload.text,
          }),
        });

        if (response.ok) {
          this.logger({
            level: "info",
            message: "Resend email accepted",
            attempt: attempt + 1,
            status: response.status,
          });
          return;
        }

        if (PERMANENT_CLIENT_ERRORS.has(response.status)) {
          this.logger({
            level: "error",
            message: "Resend rejected email with permanent client error",
            attempt: attempt + 1,
            status: response.status,
          });
          throw new Error(
            `Resend permanent delivery error (${response.status})`,
          );
        }

        lastError = new Error(
          `Resend transient delivery error (${response.status})`,
        );
        this.logger({
          level: "warn",
          message: "Resend transient error, retrying if attempts remain",
          attempt: attempt + 1,
          status: response.status,
        });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith("Resend permanent delivery error")
        ) {
          throw error;
        }
        lastError = error;
        this.logger({
          level: "warn",
          message: "Resend request failed, retrying if attempts remain",
          attempt: attempt + 1,
        });
      }

      if (attempt < this.maxRetries && this.baseDelayMs > 0) {
        const delay = this.baseDelayMs * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Resend email delivery failed");
  }
}

export function createEmailService(config: AppConfig): EmailService {
  if (config.emailProvider === "resend") {
    if (!config.resendApiKey || !config.emailFrom) {
      throw new Error(
        "Resend email provider requires RESEND_API_KEY and EMAIL_FROM.",
      );
    }
    return new ResendEmailAdapter({
      apiKey: config.resendApiKey,
      from: config.emailFrom,
    });
  }
  return new DevelopmentEmailAdapter();
}
