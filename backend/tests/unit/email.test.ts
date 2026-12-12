import { describe, expect, it, vi } from "vitest";
import { parseEnv } from "../../src/config/env.js";
import { GmailSmtpEmailAdapter } from "../../src/modules/auth/email.service.js";
import {
  renderBookingConfirmationEmail,
  renderCancellationConfirmationEmail,
} from "../../src/modules/auth/email.templates.js";

describe("email configuration and GmailSmtpEmailAdapter", () => {
  it("rejects EMAIL_PROVIDER=gmail when SMTP_USER, SMTP_APP_PASSWORD, or EMAIL_FROM is missing", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "development",
        EMAIL_PROVIDER: "gmail",
      }),
    ).toThrow(/SMTP_USER.*SMTP_APP_PASSWORD.*EMAIL_FROM/);
  });

  it("sends OTP, booking, and cancellation emails via Nodemailer without logging OTP or app password", async () => {
    const logs: unknown[] = [];
    const sendMail = vi
      .fn()
      .mockResolvedValue({ messageId: "<msg-1@gmail.com>" });
    const verify = vi.fn().mockResolvedValue(true);

    const adapter = new GmailSmtpEmailAdapter({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: "sender@gmail.com",
      appPassword: "app-password-secret",
      from: "SideStage <sender@gmail.com>",
      transporter: { sendMail, verify },
      logger: (entry) => logs.push(entry),
    });

    expect(await adapter.verifyConnection()).toBe(true);
    await adapter.sendVerificationEmail({
      to: "guest@example.com",
      code: "654321",
    });
    await adapter.sendBookingConfirmationEmail({
      to: "guest@example.com",
      eventName: "Indie Night",
      startsAt: "2030-07-12T18:00:00.000Z",
      venue: "Blue Hall",
      quantity: 2,
      reference: "BK-123",
      totalPriceFormatted: "₹1,000.00",
      status: "confirmed",
    });
    await adapter.sendCancellationConfirmationEmail({
      to: "guest@example.com",
      eventName: "Indie Night",
      reference: "BK-123",
      quantity: 2,
      status: "cancelled",
    });

    expect(sendMail).toHaveBeenCalledTimes(3);
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      to: "guest@example.com",
      from: "SideStage <sender@gmail.com>",
    });

    const serializedLogs = JSON.stringify(logs);
    expect(serializedLogs).not.toContain("654321");
    expect(serializedLogs).not.toContain("app-password-secret");
  });

  it("surfaces SMTP delivery failures cleanly without leaking credentials", async () => {
    const sendMail = vi
      .fn()
      .mockRejectedValue(
        new Error("535-5.7.8 Username and Password not accepted"),
      );
    const verify = vi.fn().mockResolvedValue(false);

    const adapter = new GmailSmtpEmailAdapter({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: "sender@gmail.com",
      appPassword: "app-password-secret",
      from: "SideStage <sender@gmail.com>",
      transporter: { sendMail, verify },
      logger: () => {},
    });

    await expect(
      adapter.sendVerificationEmail({
        to: "guest@example.com",
        code: "111222",
      }),
    ).rejects.toThrow("Email delivery failed via Gmail SMTP.");
  });

  it("escapes user-controlled content in booking and cancellation email templates", () => {
    const booking = renderBookingConfirmationEmail({
      to: "guest@example.com",
      eventName: '<script>alert("xss")</script>',
      startsAt: "2030-07-12T18:00:00.000Z",
      venue: 'Hall & "Stage"',
      quantity: 2,
      reference: "BK-123",
      totalPriceFormatted: "$50.00",
      status: "confirmed",
    });
    expect(booking.html).not.toContain("<script>");
    expect(booking.html).toContain("&lt;script&gt;");
    expect(booking.text).toContain("does not process payments");

    const cancellation = renderCancellationConfirmationEmail({
      to: "guest@example.com",
      eventName: "<img src=x onerror=alert(1)>",
      reference: "BK-123",
      quantity: 2,
      status: "cancelled",
    });
    expect(cancellation.html).not.toContain("<img");
    expect(cancellation.html).toContain("&lt;img");
    expect(cancellation.text).toContain("No monetary refund is processed");
  });
});
