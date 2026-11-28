import { fireEvent, screen, waitFor } from "@testing-library/react";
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

  it("hides the applied badge when reservation parameters change", async () => {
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
