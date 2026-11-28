import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { toInputValue } from "@/lib/format";
import { state } from "./handlers";
import { renderApp } from "./render";

describe("charging window", () => {
  it("requests the chosen duration and prefills the booking form", async () => {
    renderApp(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "3 h" }));

    await waitFor(() => expect(state.windowHours).toContain(3));
    expect(await screen.findByText("82.1%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Use this window" }));

    const start = screen.getByLabelText("Start") as HTMLInputElement;
    await waitFor(() => expect(start.value).toMatch(/T\d{2}:00$/));
    expect(start.value).toBeTruthy();
    expect(toInputValue(new Date(`${start.value}:00`))).toBe(start.value);
    expect(start).toHaveFocus();
    expect(start.getAttribute("min")).toMatch(/T\d{2}:(00|30)$/);
    expect(screen.getByText("Recommended window applied")).toBeInTheDocument();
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
