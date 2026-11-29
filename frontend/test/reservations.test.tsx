import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { TEST_CHARGER_ID, state } from "./handlers";
import { renderApp } from "./render";

async function fillFromRecommendedWindow() {
  const useWindow = await screen.findByRole("button", {
    name: "Use this window",
  });
  fireEvent.click(useWindow);
}

describe("reservations", () => {
  it("creates a reservation and reports success", async () => {
    renderApp(<Dashboard />);
    await fillFromRecommendedWindow();

    fireEvent.click(screen.getByRole("button", { name: "Reserve" }));

    await waitFor(() =>
      expect(screen.getByText(/Reserved Charger A at/)).toBeInTheDocument(),
    );
    expect(state.reservations).toHaveLength(3);
    expect(state.reservations[2]?.chargerId).toBe(TEST_CHARGER_ID);
    expect(
      screen.queryByText("Recommended window applied"),
    ).not.toBeInTheDocument();
  });

  it("hides the applied badge when the duration changes", async () => {
    renderApp(<Dashboard />);
    await fillFromRecommendedWindow();
    expect(screen.getByText("Recommended window applied")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Duration/ }));
    fireEvent.click(await screen.findByRole("option", { name: "3 h" }));

    await waitFor(() =>
      expect(
        screen.queryByText("Recommended window applied"),
      ).not.toBeInTheDocument(),
    );
  });

  it("keeps the applied badge when the charger changes", async () => {
    renderApp(<Dashboard />);
    await fillFromRecommendedWindow();
    expect(screen.getByText("Recommended window applied")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /London - Westminster/ }),
    );
    fireEvent.click(await screen.findByRole("option", { name: /Charger B/ }));

    expect(screen.getByText("Recommended window applied")).toBeInTheDocument();
  });

  it("hides the applied badge when the start time changes", async () => {
    renderApp(<Dashboard />);
    await fillFromRecommendedWindow();
    expect(screen.getByText("Recommended window applied")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const hourButton = await screen.findByRole("button", { name: /Hour/ });
    fireEvent.click(hourButton);
    const hours = (await screen.findAllByRole("option")).filter((option) =>
      /^\d{2}$/.test(option.textContent ?? ""),
    );
    const selected = hourButton.textContent?.trim();
    const other = hours.find((option) => option.textContent?.trim() !== selected);
    fireEvent.click(other ?? hours[0]!);

    await waitFor(() =>
      expect(
        screen.queryByText("Recommended window applied"),
      ).not.toBeInTheDocument(),
    );
  });

  it("maps a conflict code to a localized message", async () => {
    state.busy = true;
    renderApp(<Dashboard />);
    await fillFromRecommendedWindow();

    fireEvent.click(screen.getByRole("button", { name: "Reserve" }));

    expect(
      await screen.findByText(
        "This charger is already booked for that period. Choose another time or charger.",
      ),
    ).toBeInTheDocument();
  });

  it("keeps the highlighted entry's date readable", async () => {
    renderApp(<Dashboard />);

    const entries = await screen.findAllByText("Charger A");
    const entry = entries
      .map((element) => element.closest("li"))
      .find(Boolean);
    expect(entry).toBeDefined();
    fireEvent.mouseEnter(entry!);

    expect(entry!.querySelector(".tabular-nums")).toHaveClass("text-white/80");
  });

  it("tightens form rows and stretches the charger select", async () => {
    renderApp(<Dashboard />);
    const form = document.querySelector("form");
    expect(form).toHaveClass("gap-x-3", "gap-y-1");
    expect(form).not.toHaveClass("gap-3");

    const trigger = await screen.findByRole("button", {
      name: /London - Westminster/,
    });
    expect(trigger.closest('[data-slot="select"]')).toHaveClass("w-full");
  });

  it("offers map navigation for a reservation", async () => {
    renderApp(<Dashboard />);
    const navigate = await screen.findByRole("button", { name: "Navigate" });
    expect(navigate).toHaveClass("text-foreground");
    fireEvent.click(navigate);

    const google = await screen.findByRole("link", { name: "Google Maps" });
    expect(google).toHaveClass("text-foreground");
    expect(google).toHaveAttribute(
      "href",
      expect.stringContaining("google.com/maps/dir"),
    );
    expect(screen.getByRole("link", { name: "Waze" })).toHaveAttribute(
      "href",
      expect.stringContaining("waze.com/ul"),
    );
    expect(screen.getByRole("link", { name: "Apple Maps" })).toHaveAttribute(
      "href",
      expect.stringContaining("maps.apple.com"),
    );

    const row = google.closest("li") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("link", { name: "Google Maps" })).toBeNull();
  });

  it("cancels an own reservation and refreshes the list", async () => {
    renderApp(<Dashboard />);

    const cancel = await screen.findByRole("button", { name: "Cancel" });
    fireEvent.click(cancel);

    expect(
      await screen.findByText("Reservation cancelled."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("You have no reservations yet.")).toBeInTheDocument(),
    );
    expect(state.reservations).toHaveLength(1);
  });
});
