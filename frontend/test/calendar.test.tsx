import { fireEvent, screen, waitFor } from "@testing-library/react";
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

  it("greys out other users and links hover with the booking list", async () => {
    renderApp(<Dashboard />);

    const other = await screen.findByText(/Charger B · \d{2}:\d{2}/);
    expect(other).toHaveClass("bg-muted-foreground/20");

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
});
