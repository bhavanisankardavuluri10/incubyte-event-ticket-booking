export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapLayout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background:#f4f3ec;color:#1d2924;font-family:'DM Sans',Arial,sans-serif;line-height:1.5;">
  <div style="max-width:560px;margin:0 auto;background:#fffefa;border:1px solid #d7dcd5;border-radius:12px;padding:28px;">
    <div style="font-weight:800;letter-spacing:0.08em;color:#204e43;font-size:14px;margin-bottom:16px;">CROWDCUE</div>
    ${bodyHtml}
    <hr style="border:none;border-top:1px solid #d7dcd5;margin:24px 0 16px;" />
    <p style="margin:0;font-size:12px;color:#68726d;">CrowdCue Event Ticketing · Reservation record only (no payment processing).</p>
  </div>
</body>
</html>`;
}

export function renderOtpEmail(code: string): {
  subject: string;
  html: string;
  text: string;
} {
  const safeCode = escapeHtml(code);
  return {
    subject: "Verify your CrowdCue email address",
    html: wrapLayout(
      "Verify your CrowdCue email address",
      `<h1 style="margin:0 0 12px;font-size:20px;color:#1d2924;">Verify your email</h1>
      <p style="margin:0 0 16px;">Use the verification code below to activate your CrowdCue account:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:0.2em;color:#204e43;background:#f4f3ec;padding:14px 18px;border-radius:8px;display:inline-block;margin-bottom:16px;">${safeCode}</div>
      <p style="margin:0 0 8px;font-size:14px;color:#1d2924;">This code expires in 10 minutes. Never share this code with anyone.</p>
      <p style="margin:0;font-size:14px;color:#68726d;">If you did not request this code, you can safely ignore this email.</p>`,
    ),
    text: `Verify your CrowdCue email address\n\nYour verification code is: ${code}\n\nThis code expires in 10 minutes. Never share this code with anyone.\nIf you did not request this code, you can safely ignore this email.`,
  };
}

export type BookingConfirmationEmail = {
  to: string;
  eventName: string;
  startsAt: string;
  venue: string;
  quantity: number;
  reference: string;
  totalPriceFormatted: string;
  status: string;
};

export function renderBookingConfirmationEmail(
  data: BookingConfirmationEmail,
): { subject: string; html: string; text: string } {
  const eventName = escapeHtml(data.eventName);
  const startsAt = escapeHtml(data.startsAt);
  const venue = escapeHtml(data.venue);
  const reference = escapeHtml(data.reference);
  const total = escapeHtml(data.totalPriceFormatted);
  const status = escapeHtml(data.status);

  return {
    subject: `Booking confirmed: ${data.eventName} (${data.reference})`,
    html: wrapLayout(
      `Booking confirmed: ${data.eventName}`,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#1d2924;">Booking confirmed</h1>
      <p style="margin:0 0 16px;">Your ticket reservation is confirmed. Note: SideStage records reservations only and does not process payments.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#68726d;">Reference</td><td style="padding:6px 0;font-weight:600;">${reference}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Event</td><td style="padding:6px 0;font-weight:600;">${eventName}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Date</td><td style="padding:6px 0;">${startsAt}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Venue</td><td style="padding:6px 0;">${venue}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Quantity</td><td style="padding:6px 0;">${data.quantity}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Total</td><td style="padding:6px 0;font-weight:600;">${total}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Status</td><td style="padding:6px 0;">${status}</td></tr>
      </table>`,
    ),
    text: `Booking confirmed (${data.reference})\nEvent: ${data.eventName}\nDate: ${data.startsAt}\nVenue: ${data.venue}\nQuantity: ${data.quantity}\nTotal: ${data.totalPriceFormatted}\nStatus: ${data.status}\n\nNote: SideStage records reservations only and does not process payments.`,
  };
}

export type CancellationConfirmationEmail = {
  to: string;
  eventName: string;
  reference: string;
  quantity: number;
  status: string;
};

export function renderCancellationConfirmationEmail(
  data: CancellationConfirmationEmail,
): { subject: string; html: string; text: string } {
  const eventName = escapeHtml(data.eventName);
  const reference = escapeHtml(data.reference);
  const status = escapeHtml(data.status);

  return {
    subject: `Booking cancelled: ${data.eventName} (${data.reference})`,
    html: wrapLayout(
      `Booking cancelled: ${data.eventName}`,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#1d2924;">Booking cancelled</h1>
      <p style="margin:0 0 16px;">Your reservation has been cancelled and the reserved seats have been restored to event inventory. No monetary refund is processed because SideStage does not process payments.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#68726d;">Reference</td><td style="padding:6px 0;font-weight:600;">${reference}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Event</td><td style="padding:6px 0;font-weight:600;">${eventName}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Cancelled quantity</td><td style="padding:6px 0;">${data.quantity}</td></tr>
        <tr><td style="padding:6px 0;color:#68726d;">Status</td><td style="padding:6px 0;">${status}</td></tr>
      </table>`,
    ),
    text: `Booking cancelled (${data.reference})\nEvent: ${data.eventName}\nCancelled quantity: ${data.quantity}\nStatus: ${data.status}\n\nReserved seats have been restored to event inventory. No monetary refund is processed because SideStage does not process payments.`,
  };
}
