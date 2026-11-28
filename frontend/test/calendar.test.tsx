import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { layoutSegments } from "@/components/calendar-panel";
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
    expect(filter.closest('[data-slot="select"]')?.parentElement).toHaveClass(
      "md:order-2",
    );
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

  it("persists the filter and checkbox across remounts", async () => {
    const view = renderApp(<Dashboard />);
    fireEvent.click(await screen.findByRole("checkbox"));
    await waitFor(() =>
      expect(screen.queryByText(/Charger B · \d{2}:\d{2}/)).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: /All chargers/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Charger B" }));
    await waitFor(() =>
      expect(
        window.localStorage.getItem("green-charging-calendar-preferences"),
      ).toContain('"filter":"22222222-2222-4222-8222-222222222222"'),
    );

    view.unmount();
    renderApp(<Dashboard />);

    expect(await screen.findByRole("checkbox")).toBeChecked();
    expect(screen.getByRole("button", { name: /Charger B/ })).toBeInTheDocument();
  });

  it("shows only my reservations when the checkbox is on", async () => {
    renderApp(<Dashboard />);
    expect(await screen.findByText(/Charger B · \d{2}:\d{2}/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox"));

    await waitFor(() =>
      expect(screen.queryByText(/Charger B · \d{2}:\d{2}/)).not.toBeInTheDocument(),
    );
    expect(screen.getByText(/Charger A · \d{2}:\d{2}/)).toBeInTheDocument();
  });

  it("replaces the calendar with export options for my reservations", async () => {
    renderApp(<Dashboard />);
    const exportButton = await screen.findByRole("button", {
      name: "Export reservations",
    });
    expect(exportButton).toHaveClass("w-full");
    expect(
      screen
        .getByRole("button", { name: /All chargers/ })
        .closest('[data-slot="select"]'),
    ).toHaveClass("w-full");
    fireEvent.click(exportButton);

    const title = await screen.findByText("Export my reservations");
    const panel = title.parentElement?.parentElement as HTMLElement;
    expect(
      within(panel).getByRole("button", { name: "Download CSV" }),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole("button", {
        name: "Download ICS (Apple Calendar)",
      }),
    ).toBeInTheDocument();
    expect(
      within(panel).getAllByRole("link", { name: "Google Calendar" }).length,
    ).toBeGreaterThan(0);

    fireEvent.click(within(panel).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Export my reservations")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Export reservations" }),
    ).toBeInTheDocument();
  });
});

describe("segment layout", () => {
  it("places overlapping segments side by side", () => {
    const result = layoutSegments([
      { id: "a", start: 0, end: 60, top: 0, height: 10 },
      { id: "b", start: 30, end: 90, top: 0, height: 10 },
      { id: "c", start: 120, end: 180, top: 0, height: 10 },
    ]);

    expect(result.find((item) => item.id === "a")).toMatchObject({
      lane: 0,
      lanes: 2,
    });
    expect(result.find((item) => item.id === "b")).toMatchObject({
      lane: 1,
      lanes: 2,
    });
    expect(result.find((item) => item.id === "c")).toMatchObject({
      lane: 0,
      lanes: 1,
    });
  });
});
