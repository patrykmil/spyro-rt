import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { renderApp } from "./render";

describe("reservation calendar", () => {
  it("renders booked slots with their charger and time", async () => {
    renderApp(<Dashboard />);

    await waitFor(() => {
      expect(screen.getAllByText(/Charger A · \d{2}:\d{2}/).length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText(/Charger B · \d{2}:\d{2}/).length).toBeGreaterThan(0);
  });
});
