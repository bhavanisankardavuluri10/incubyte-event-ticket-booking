import nodemailer, { type Transporter } from "nodemailer";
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

export class DevelopmentEmailAdapter extends InMemoryEmailAdapter {
  constructor(private readonly isProduction = false) {
    super();
  }

  override async sendVerificationEmail(
    message: VerificationEmail,
  ): Promise<void> {
    await super.sendVerificationEmail(message);
    if (!this.isProduction) {
      console.info(
        `[SIMULATED EMAIL - NOT DELIVERED] purpose=otp_verification to=${message.to} otp=${message.code} timestamp=${new Date().toISOString()}`,
      );
    }
  }
}

export type GmailSmtpAdapterOptions = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  appPassword: string;
  from: string;
  transporter?: Pick<Transporter, "sendMail" | "verify">;
  logger?: (event: {
    level: "info" | "error";
    message: string;
    messageId?: string;
  }) => void;
};

export class GmailSmtpEmailAdapter implements EmailService {
  private readonly transporter: Pick<Transporter, "sendMail" | "verify">;
  private readonly logger: NonNullable<GmailSmtpAdapterOptions["logger"]>;

  constructor(private readonly options: GmailSmtpAdapterOptions) {
    this.transporter =
      options.transporter ??
      nodemailer.createTransport({
        host: options.host,
        port: options.port,
        secure: options.secure,
        auth: {
          user: options.user,
          pass: options.appPassword,
        },
      });
    this.logger =
      options.logger ??
      ((entry) => {
        if (entry.level === "error") {
          console.error(JSON.stringify(entry));
        }
      });
  }

  async verifyConnection(): Promise<boolean> {
    return this.transporter.verify();
  }

  async sendVerificationEmail(email: VerificationEmail): Promise<void> {
    const rendered = renderOtpEmail(email.code);
    await this.sendMail({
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
    await this.sendMail({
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
    await this.sendMail({
      to: email.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
  }

  private async sendMail(payload: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<void> {
    try {
      const info = await this.transporter.sendMail({
        from: this.options.from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      });
      this.logger({
        level: "info",
        message: "Gmail SMTP email accepted",
        messageId: info.messageId,
      });
    } catch {
      this.logger({
        level: "error",
        message: "Gmail SMTP delivery failed",
      });
      throw new Error("Email delivery failed via Gmail SMTP.");
    }
  }
}

export function createEmailService(config: AppConfig): EmailService {
  if (config.emailProvider === "gmail") {
    if (!config.smtpUser || !config.smtpAppPassword || !config.emailFrom) {
      throw new Error(
        "Gmail email provider requires SMTP_USER, SMTP_APP_PASSWORD, and EMAIL_FROM.",
      );
    }
    return new GmailSmtpEmailAdapter({
      host: config.smtpHost ?? "smtp.gmail.com",
      port: config.smtpPort ?? 465,
      secure: config.smtpSecure ?? true,
      user: config.smtpUser,
      appPassword: config.smtpAppPassword,
      from: config.emailFrom,
    });
  }
  return new DevelopmentEmailAdapter(config.nodeEnv === "production");
}
