import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { state } from "./handlers";
import { renderApp } from "./render";

describe("charging window", () => {
  it("requests the chosen duration and prefills the booking form", async () => {
    renderApp(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "3 h" }));

    await waitFor(() => expect(state.windowHours).toContain(3));
    expect(await screen.findByText("82.1%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Use this window" }));

    const start = screen.getByRole("button", { name: "Start" });
    await waitFor(() => expect(start).toHaveTextContent(/\d{2}:\d{2}/));
    expect(start).toHaveFocus();
    expect(screen.getByText("Recommended window applied")).toBeInTheDocument();
    const draft = document.querySelector('[data-slot="booking-draft"]');
    expect(draft).not.toBeNull();
    expect(draft).toHaveClass("border-2", "text-[11px]", "bg-emerald-500/10");
  });

  it("shows a translated message when no complete window exists", async () => {
    renderApp(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "6 h" }));

    expect(
      await screen.findByText(
        "The forecast has no complete window. Try a shorter duration.",
      ),
    ).toBeInTheDocument();
  });
});
