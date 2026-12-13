import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../src/App";
import { AuthProvider } from "../src/features/auth/AuthProvider";

describe("event directory smoke test", () => {
  it("renders the API-backed empty event state accessibly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          events: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        }),
      }),
    );
    render(
      <MemoryRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeVisible();
    expect(await screen.findByText(/no events match/i)).toBeVisible();
  });
});
