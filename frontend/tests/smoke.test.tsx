import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";

describe("event directory smoke test", () => {
  it("renders the empty event state accessibly", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Events" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      "No events available.",
    );
  });
});
