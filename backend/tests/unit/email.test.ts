import { describe, expect, it, vi } from "vitest";
import { parseEnv } from "../../src/config/env.js";
import { ResendEmailAdapter } from "../../src/modules/auth/email.service.js";
import {
  renderBookingConfirmationEmail,
  renderCancellationConfirmationEmail,
} from "../../src/modules/auth/email.templates.js";

describe("email configuration and ResendEmailAdapter", () => {
  it("rejects EMAIL_PROVIDER=resend when RESEND_API_KEY or EMAIL_FROM is missing", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "development",
        EMAIL_PROVIDER: "resend",
      }),
    ).toThrow(/RESEND_API_KEY.*EMAIL_FROM/);
  });

  it("retries transient 5xx failures and succeeds without logging OTP or secrets", async () => {
    const logs: unknown[] = [];
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("upstream error", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "em_1" }), { status: 200 }),
      );

    const adapter = new ResendEmailAdapter({
      apiKey: "re_test_secret_123",
      from: "tickets@example.com",
      baseDelayMs: 0,
      maxRetries: 2,
      fetchImpl: fetchMock,
      logger: (entry) => logs.push(entry),
    });

    await adapter.sendVerificationEmail({
      to: "guest@example.com",
      code: "654321",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const serializedLogs = JSON.stringify(logs);
    expect(serializedLogs).not.toContain("654321");
    expect(serializedLogs).not.toContain("re_test_secret_123");
  });

  it("does not retry permanent 4xx client errors", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("invalid domain", { status: 422 }));

    const adapter = new ResendEmailAdapter({
      apiKey: "re_test_secret_123",
      from: "tickets@example.com",
      baseDelayMs: 0,
      maxRetries: 2,
      fetchImpl: fetchMock,
      logger: () => {},
    });

    await expect(
      adapter.sendVerificationEmail({
        to: "guest@example.com",
        code: "111222",
      }),
    ).rejects.toThrow(/permanent delivery error \(422\)/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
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
