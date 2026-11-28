import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import {
  OTHER_CLIENT_ID,
  TEST_CHARGER_ID,
  state,
} from "./handlers";
import { renderApp } from "./render";

describe("reservation calendar", () => {
  it("renders booked slots with their charger and time", async () => {
    renderApp(<Dashboard />);

    await waitFor(() => {
      expect(screen.getAllByText(/Charger A · \d{2}:\d{2}/).length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText(/Charger B · \d{2}:\d{2}/).length).toBeGreaterThan(0);
    const filter = screen.getByRole("button", { name: /All chargers/ });
    expect(filter.closest('[data-slot="select"]')).toHaveClass("md:order-2");
  });

  it("greys out other users and links hover with the booking list", async () => {
    renderApp(<Dashboard />);

    const other = await screen.findByText(/Charger B · \d{2}:\d{2}/);
    expect(other).toHaveClass("bg-muted-foreground/20");
    fireEvent.mouseEnter(other);
    expect(other).toHaveClass("bg-muted-foreground/20");
    expect(other).not.toHaveClass("bg-sky-700/70");

    const mine = await screen.findByText(/Charger A · \d{2}:\d{2}/);
    const entry = screen
      .getAllByText("Charger A")
      .map((element) => element.closest("li"))
      .find(Boolean);
    expect(entry).toBeDefined();

    fireEvent.mouseEnter(mine);
    expect(entry).toHaveClass("bg-sky-700/70");
    fireEvent.mouseLeave(mine);
    expect(entry).not.toHaveClass("bg-sky-700/70");

    fireEvent.mouseEnter(entry!);
    expect(mine).toHaveClass("bg-sky-700/70");
  });

  it("marks an occupied draft in red", async () => {
    const start = new Date();
    start.setHours(start.getHours() + 1, 0, 0, 0);
    state.reservations.push({
      id: "66666666-6666-4666-8666-666666666666",
      chargerId: TEST_CHARGER_ID,
      clientId: OTHER_CLIENT_ID,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 3_600_000).toISOString(),
      createdAt: "2026-01-01T00:00:00Z",
    });

    renderApp(<Dashboard />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Use this window" }),
    );

    expect(document.querySelector('[data-slot="booking-draft"]')).toHaveClass(
      "border-destructive",
    );
    expect(screen.getByRole("button", { name: "Reserve" })).toHaveAttribute(
      "data-variant",
      "destructive",
    );
  });
});
