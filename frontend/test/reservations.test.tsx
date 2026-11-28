import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { toInputValue } from "@/lib/format";
import {
  TEST_CHARGER_ID,
  state,
} from "./handlers";
import { renderApp } from "./render";

function futureStart() {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  date.setHours(10, 0, 0, 0);
  return date;
}

describe("reservations", () => {
  it("creates a reservation and reports success", async () => {
    renderApp(<Dashboard />);

    const input = await screen.findByLabelText("Start");
    fireEvent.change(input, { target: { value: toInputValue(futureStart()) } });
    fireEvent.click(screen.getByRole("button", { name: "Reserve" }));

    await waitFor(() =>
      expect(screen.getByText(/Reserved Charger A at/)).toBeInTheDocument(),
    );
    expect(
      state.reservations.some((item) => item.chargerId === TEST_CHARGER_ID && item.startsAt === futureStart().toISOString()),
    ).toBe(true);
  });

  it("maps a conflict code to a localized message", async () => {
    state.busy = true;
    renderApp(<Dashboard />);

    const input = await screen.findByLabelText("Start");
    fireEvent.change(input, { target: { value: toInputValue(futureStart()) } });
    fireEvent.click(screen.getByRole("button", { name: "Reserve" }));

    expect(
      await screen.findByText(
        "This charger is already booked for that period. Choose another time or charger.",
      ),
    ).toBeInTheDocument();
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
