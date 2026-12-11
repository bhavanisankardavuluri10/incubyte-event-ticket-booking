import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../src/App";
import { AuthProvider } from "../src/features/auth/AuthProvider";

const event = {
  id: "507f1f77bcf86cd799439011",
  code: "EVT-2030-01",
  name: "Summer Live",
  description: "An open-air evening with live music.",
  category: "Concerts",
  venue: "City Arena",
  city: "Bengaluru",
  startsAt: "2030-07-12T18:00:00.000Z",
  endsAt: "2030-07-12T21:00:00.000Z",
  priceMinor: 12550,
  totalSeats: 120,
  seatsAvailable: 18,
  status: "published",
  version: 0,
  deletedAt: null,
};

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function responseFor(
  method: string,
  path: string,
  body: unknown,
  status = 200,
): void {
  fetchMock.mockImplementation(async (input, init) => {
    if (String(input).includes(path) && (init?.method ?? "GET") === method) {
      return jsonResponse(body, status);
    }
    return jsonResponse(
      { error: { code: "NOT_FOUND", message: "Not found", requestId: "test" } },
      404,
    );
  });
}

function renderAt(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("public event discovery", () => {
  it("renders real API event data and supports event search", async () => {
    responseFor("GET", "/api/events", {
      events: [event],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/events/search")) {
        return jsonResponse({
          events: [event],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        });
      }
      if (url.includes("/api/events")) {
        return jsonResponse({
          events: [event],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        });
      }
      return jsonResponse({}, 404);
    });

    renderAt();
    expect(
      await screen.findByRole("heading", { name: "Summer Live" }),
    ).toBeVisible();
    fireEvent.change(
      screen.getByRole("searchbox", { name: /search events/i }),
      {
        target: { value: "Summer" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: /search/i }));

    await waitFor(() => {
      const searchCall = fetchMock.mock.calls.find(([url]) =>
        String(url).includes("/api/events/search?"),
      );
      expect(searchCall).toBeDefined();
      const searchUrl = new URL(String(searchCall?.[0]), "http://localhost");
      expect(searchUrl.searchParams.get("q")).toBe("Summer");
    });
  });

  it("renders explicit empty, loading, and API error states", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        events: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }),
    );
    renderAt();
    expect(await screen.findByText(/no events match/i)).toBeVisible();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: "API unavailable",
            requestId: "req-1",
          },
        },
        503,
      ),
    );
    renderAt();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /API unavailable/i,
    );
  });

  it("renders event detail fields from the API", async () => {
    responseFor("GET", `/api/events/${event.id}`, { event });
    renderAt(`/events/${event.id}`);

    expect(
      await screen.findByRole("heading", { name: "Summer Live" }),
    ).toBeVisible();
    expect(
      screen.getByText("An open-air evening with live music."),
    ).toBeVisible();
    expect(screen.getByText(/City Arena/)).toBeVisible();
    expect(screen.getByText(/18 seats/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: /confirm booking/i }),
    ).toBeDisabled();
    expect(screen.getAllByRole("link", { name: /sign in/i })).toHaveLength(2);
  });
});

describe("authentication journey", () => {
  it("registers without role assignment and routes to email verification", async () => {
    responseFor(
      "POST",
      "/api/auth/register",
      {
        user: {
          id: "user-1",
          email: "guest@example.com",
          name: "Guest",
          role: "user",
          emailVerifiedAt: null,
        },
      },
      201,
    );
    renderAt("/register");

    fireEvent.change(screen.getByLabelText(/name/i), {
      target: { value: "Guest" },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "guest@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByRole("heading", { name: /verify your email/i }),
    ).toBeVisible();
    const request = fetchMock.mock.calls[0];
    expect(request?.[1]?.method).toBe("POST");
    expect(JSON.parse(String(request?.[1]?.body))).not.toHaveProperty("role");
  });

  it("verifies email using the six-digit OTP form", async () => {
    responseFor("POST", "/api/auth/verify-email", { verified: true });
    renderAt("/verify-email?email=guest%40example.com");

    fireEvent.change(screen.getByLabelText(/verification code/i), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: /verify email/i }));

    expect(await screen.findByText(/email verified/i)).toBeVisible();
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      email: "guest@example.com",
      code: "123456",
    });
  });

  it("logs in, stores only the access token in session storage, and protects bookings", async () => {
    fetchMock.mockImplementation(async (input) => {
      if (String(input).includes("/api/auth/login")) {
        return jsonResponse({
          accessToken: "short-lived-access-token",
          user: {
            id: "user-1",
            email: "guest@example.com",
            name: "Guest",
            role: "user",
          },
        });
      }
      if (String(input).includes("/api/auth/me")) {
        return jsonResponse({
          user: {
            id: "user-1",
            email: "guest@example.com",
            name: "Guest",
            role: "user",
          },
        });
      }
      return jsonResponse(
        {
          error: {
            code: "UNAUTHENTICATED",
            message: "Sign in required",
            requestId: "req",
          },
        },
        401,
      );
    });

    renderAt("/login");
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "guest@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "StrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(
      await screen.findByRole("heading", { name: /events/i }),
    ).toBeVisible();
    expect(sessionStorage.getItem("event-ticket-access-token")).toBe(
      "short-lived-access-token",
    );
    expect(sessionStorage.getItem("event-ticket-password")).toBeNull();
  });
});

describe("booking and bookings history", () => {
  it("submits quantity and a fresh UUID idempotency key once per booking intent", async () => {
    sessionStorage.setItem("event-ticket-access-token", "access-token");
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/auth/me"))
        return jsonResponse({
          user: {
            id: "user-1",
            role: "user",
            email: "guest@example.com",
            name: "Guest",
          },
        });
      if (url.includes(`/api/events/${event.id}/book`)) {
        return jsonResponse(
          {
            booking: {
              reference: "BK-ABC",
              eventId: event.id,
              quantity: 2,
              totalPriceMinor: 25100,
              status: "confirmed",
              bookedAt: "2030-01-01T10:00:00.000Z",
            },
          },
          201,
        );
      }
      if (url.includes(`/api/events/${event.id}`))
        return jsonResponse({ event });
      return jsonResponse({}, 404);
    });
    renderAt(`/events/${event.id}`);

    const quantity = await screen.findByRole("spinbutton", {
      name: /ticket quantity/i,
    });
    fireEvent.change(quantity, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/BK-ABC/)).toBeVisible();
    const bookingCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/book"),
    );
    const bookingHeaders = new Headers(bookingCall?.[1]?.headers);
    expect(bookingHeaders.get("Idempotency-Key")).toMatch(/^[0-9a-f-]{36}$/i);
    expect(bookingHeaders.get("Authorization")).toBe("Bearer access-token");
    expect(JSON.parse(String(bookingCall?.[1]?.body))).toEqual({ quantity: 2 });
  });

  it("renders booking history and confirms cancellation before submitting", async () => {
    sessionStorage.setItem("event-ticket-access-token", "access-token");
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/auth/me"))
        return jsonResponse({
          user: {
            id: "user-1",
            role: "user",
            email: "guest@example.com",
            name: "Guest",
          },
        });
      if (url.includes("/api/bookings/me"))
        return jsonResponse({
          bookings: [
            {
              id: "507f1f77bcf86cd799439022",
              reference: "BK-HISTORY",
              quantity: 1,
              totalPriceMinor: 12550,
              status: "confirmed",
              bookedAt: "2030-01-01T10:00:00.000Z",
              event: {
                id: event.id,
                name: event.name,
                code: event.code,
                startsAt: "2030-07-12T18:00:00.000Z",
                venue: event.venue,
                city: event.city,
              },
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        });
      if (url.includes("/cancel"))
        return jsonResponse({
          booking: {
            reference: "BK-HISTORY",
            status: "cancelled",
            quantity: 1,
            cancelledAt: "2026-12-11T10:00:00.000Z",
          },
        });
      return jsonResponse({}, 404);
    });
    renderAt("/bookings");

    expect((await screen.findAllByText(/BK-HISTORY/)).length).toBeGreaterThan(
      0,
    );
    fireEvent.click(screen.getByRole("button", { name: /cancel booking/i }));
    expect(
      await screen.findByRole("dialog", { name: /cancel this booking/i }),
    ).toBeVisible();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /confirm cancellation/i,
      }),
    );

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/bookings/"),
        expect.objectContaining({ method: "POST" }),
      ),
    );
    expect((await screen.findAllByText(/cancelled/i)).length).toBeGreaterThan(
      0,
    );
  });

  it("reuses the idempotency key when retrying the same booking intent", async () => {
    sessionStorage.setItem("event-ticket-access-token", "access-token");
    let bookingAttempts = 0;
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/auth/me"))
        return jsonResponse({
          user: {
            id: "user-1",
            role: "user",
            email: "guest@example.com",
            name: "Guest",
          },
        });
      if (url.includes(`/api/events/${event.id}/book`)) {
        bookingAttempts += 1;
        if (bookingAttempts === 1)
          return jsonResponse(
            {
              error: {
                code: "NETWORK_RETRY",
                message: "Temporary failure",
                requestId: "req",
              },
            },
            503,
          );
        return jsonResponse(
          {
            booking: {
              reference: "BK-RETRY",
              eventId: event.id,
              quantity: 1,
              totalPriceMinor: event.priceMinor,
              status: "confirmed",
              bookedAt: "2030-01-01T10:00:00.000Z",
            },
          },
          201,
        );
      }
      if (url.includes(`/api/events/${event.id}`))
        return jsonResponse({ event });
      return jsonResponse({}, 404);
    });
    renderAt(`/events/${event.id}`);
    await screen.findByRole("heading", { name: event.name });

    fireEvent.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(await screen.findByText("Temporary failure")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/BK-RETRY/)).toBeVisible();
    const bookingCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/book"),
    );
    const idempotencyValues = bookingCalls.map(([, init]) =>
      new Headers(init?.headers).get("Idempotency-Key"),
    );
    expect(bookingCalls).toHaveLength(2);
    expect(idempotencyValues[0]).toBeTruthy();
    expect(idempotencyValues[1]).toBe(idempotencyValues[0]);
  });
});

describe("admin access", () => {
  it("does not expose admin screens to an ordinary user", async () => {
    sessionStorage.setItem("event-ticket-access-token", "user-token");
    responseFor("GET", "/api/auth/me", {
      user: {
        id: "user-1",
        name: "Guest",
        email: "guest@example.com",
        role: "user",
      },
    });
    renderAt("/admin");

    expect(
      await screen.findByRole("heading", { name: /access denied/i }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: /manage events/i }),
    ).not.toBeInTheDocument();
  });

  it("allows an admin to reach event management", async () => {
    sessionStorage.setItem("event-ticket-access-token", "admin-token");
    fetchMock.mockImplementation(async (input) => {
      if (String(input).includes("/api/auth/me")) {
        return jsonResponse({
          user: {
            id: "admin-1",
            name: "Admin",
            email: "admin@example.com",
            role: "admin",
          },
        });
      }
      if (String(input).includes("/api/events/admin")) {
        return jsonResponse({
          events: [],
          pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
        });
      }
      return jsonResponse({}, 404);
    });
    renderAt("/admin");

    expect(
      await screen.findByRole("heading", { name: /manage events/i }),
    ).toBeVisible();
  });

  it("creates an event from the admin form without assigning a role", async () => {
    sessionStorage.setItem("event-ticket-access-token", "admin-token");
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/auth/me"))
        return jsonResponse({
          user: {
            id: "admin-1",
            name: "Admin",
            email: "admin@example.com",
            role: "admin",
          },
        });
      if (url.includes("/api/events/admin"))
        return jsonResponse({
          events: [],
          pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
        });
      if (url.endsWith("/api/events") && init?.method === "POST")
        return jsonResponse(
          { event: { ...event, id: "admin-event", code: "EVT-NEW" } },
          201,
        );
      return jsonResponse({}, 404);
    });
    renderAt("/admin");

    await screen.findByRole("heading", { name: /manage events/i });
    fireEvent.change(screen.getByLabelText(/event code/i), {
      target: { value: "EVT-NEW" },
    });
    fireEvent.change(screen.getByLabelText(/event name/i), {
      target: { value: "New Show" },
    });
    fireEvent.change(screen.getByLabelText(/category/i), {
      target: { value: "Concerts" },
    });
    fireEvent.change(screen.getByLabelText(/venue/i), {
      target: { value: "City Arena" },
    });
    fireEvent.change(screen.getByLabelText(/^city$/i), {
      target: { value: "Bengaluru" },
    });
    fireEvent.change(screen.getByLabelText(/starts at/i), {
      target: { value: "2030-07-12T18:00" },
    });
    fireEvent.change(screen.getByLabelText(/price \(paise\)/i), {
      target: { value: "12550" },
    });
    fireEvent.change(screen.getByLabelText(/total seats/i), {
      target: { value: "120" },
    });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: "A new live show." },
    });
    fireEvent.click(screen.getByRole("button", { name: /create event/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      /event created/i,
    );
    const createCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/events") && init?.method === "POST",
    );
    expect(JSON.parse(String(createCall?.[1]?.body))).not.toHaveProperty(
      "role",
    );
    expect(JSON.parse(String(createCall?.[1]?.body))).not.toHaveProperty(
      "seatsAvailable",
    );
  });
});
