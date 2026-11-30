import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CalendarPanel, layoutSegments } from "@/components/calendar-panel";
import { Dashboard } from "@/components/dashboard";
import {
  OTHER_CHARGER_ID,
  OTHER_CLIENT_ID,
  TEST_CHARGER_ID,
  TEST_CLIENT_ID,
  state,
} from "./handlers";
import { renderApp } from "./render";
import { server } from "./server";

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

  it("focuses the draft hour when start or duration changes", async () => {
    const start = new Date();
    start.setHours(14, 0, 0, 0);
    const renderDraft = (hours: number) =>
      renderApp(
        <CalendarPanel
          draft={{ start: start.toISOString(), hours }}
          hoveredId={null}
          onHover={() => {}}
          draftInvalid={false}
        />,
      );

    for (const hours of [1, 6]) {
      const view = renderDraft(hours);
      const grid = await waitFor(() => {
        const node = view.container.querySelector(".calendar-scroll");
        expect(node).toBeInTheDocument();
        return node as HTMLElement;
      });
      expect(grid.parentElement?.scrollTop).toBeGreaterThan(0);
      view.unmount();
    }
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

  it("marks reservations of the selected charger with stripes", async () => {
    renderApp(<Dashboard />);
    const slots = await screen.findAllByLabelText(/Charger A ·/);
    expect(
      slots.some((slot) => slot.classList.contains("selected-charger-slot")),
    ).toBe(true);
  });

  it("collapses extra overlapping reservations behind a +N chip", async () => {
    const startsAt = new Date();
    startsAt.setHours(startsAt.getHours() + 2, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
    const chargerIds = [
      TEST_CHARGER_ID,
      OTHER_CHARGER_ID,
      "33333333-3333-4333-8333-333333333333",
    ];
    const rows = Array.from({ length: 6 }, (_, index) => ({
      id: `60000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      chargerId: chargerIds[index % chargerIds.length]!,
      clientId: OTHER_CLIENT_ID,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      createdAt: "2026-01-01T00:00:00.000Z",
    }));
    server.use(http.get("*/api/reservations", () => HttpResponse.json(rows)));
    renderApp(<Dashboard />);

    const chip = await screen.findByRole("button", { name: "+3" });
    fireEvent.click(chip);
    expect(
      screen.getByRole("button", { name: "Show fewer reservations" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "+3" })).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Show fewer reservations" }),
    );
    expect(await screen.findByRole("button", { name: "+3" })).toBeInTheDocument();
  });

  it("never collapses my own reservations into the +N chip", async () => {
    const startsAt = new Date();
    startsAt.setHours(startsAt.getHours() + 2, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
    const chargerIds = [
      TEST_CHARGER_ID,
      OTHER_CHARGER_ID,
      "33333333-3333-4333-8333-333333333333",
    ];
    const rows = Array.from({ length: 6 }, (_, index) => ({
      id: `70000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      chargerId: chargerIds[index % chargerIds.length]!,
      clientId: index < 2 ? TEST_CLIENT_ID : OTHER_CLIENT_ID,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      createdAt: "2026-01-01T00:00:00.000Z",
    }));
    server.use(http.get("*/api/reservations", () => HttpResponse.json(rows)));
    renderApp(<Dashboard />);

    expect(await screen.findByRole("button", { name: "+3" })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-own="true"]')).toHaveLength(2);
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

  it("collapses lanes beyond the cap into an overflow block", () => {
    const input = Array.from({ length: 6 }, (_, index) => ({
      id: `s-${index}`,
      start: 0,
      end: 60,
      top: index * 10,
      height: 10,
    }));
    const result = layoutSegments(input, 3);

    expect(result).toHaveLength(4);
    expect(result.every((item) => item.lanes === 4)).toBe(true);
    expect(result.find((item) => item.overflow)).toMatchObject({
      lane: 3,
      count: 3,
      top: 30,
      height: 30,
    });
  });

  it("never puts overlapping segments on the same lane when some are pinned", () => {
    const result = layoutSegments([
      { id: "0", start: 0, end: 30, top: 0, height: 10, pinned: true },
      { id: "1", start: 20, end: 50, top: 0, height: 10, pinned: true },
      { id: "2", start: 50, end: 90, top: 0, height: 10, pinned: true },
      { id: "3", start: 20, end: 40, top: 0, height: 10 },
      { id: "4", start: 50, end: 60, top: 0, height: 10 },
      { id: "5", start: 0, end: 40, top: 0, height: 10 },
      { id: "6", start: 30, end: 50, top: 0, height: 10 },
    ]);

    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const a = result[i]!;
        const b = result[j]!;
        if (a.lane === b.lane) {
          expect(a.start >= b.end || b.start >= a.end).toBe(true);
        }
      }
    }
  });

  it("keeps pinned segments visible even when the cap is exceeded", () => {
    const input = Array.from({ length: 6 }, (_, index) => ({
      id: `s-${index}`,
      start: 0,
      end: 60,
      top: index * 10,
      height: 10,
      pinned: index < 2,
    }));
    const result = layoutSegments(input, 3);

    expect(result.find((item) => item.id === "s-0")?.lane).toBe(0);
    expect(result.find((item) => item.id === "s-1")?.lane).toBe(1);
    expect(result.filter((item) => item.pinned).some((item) => item.overflow)).toBe(
      false,
    );
    expect(
      result.filter((item) => item.pinned).every((item) => !item.overflow),
    ).toBe(true);
    expect(result.find((item) => item.overflow)?.count).toBe(3);
  });
});
