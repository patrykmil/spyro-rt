import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleSwitcher } from "@/components/controls";
import { DateTimePicker } from "@/components/date-time-picker";
import { renderApp } from "./render";

describe("date time picker", () => {
  it("opens a calendar and a 24-hour time field in Polish", async () => {
    renderApp(
      <>
        <LocaleSwitcher />
        <DateTimePicker label="Start" value="" onChange={vi.fn()} />
      </>,
    );

    fireEvent.click(screen.getByRole("button", { name: "PL" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(await screen.findByRole("grid")).toBeInTheDocument();
    expect(screen.getByText("Godzina")).toBeInTheDocument();
    expect(screen.getAllByRole("spinbutton").length).toBeGreaterThan(0);
  });
});
