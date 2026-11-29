import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LocaleSwitcher } from "@/components/controls";
import {
  DateTimePicker,
  timeChoices,
} from "@/components/date-time-picker";
import { renderApp } from "./render";

describe("date time picker", () => {
  it("opens a calendar and list-based time fields in Polish", async () => {
    renderApp(
      <>
        <LocaleSwitcher />
        <DateTimePicker label="Start" value="" onChange={vi.fn()} />
      </>,
    );

    fireEvent.click(screen.getByRole("button", { name: "PL" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(await screen.findByRole("grid")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveClass("mobile-date-popover");
    expect(screen.getByText("Czas")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Godzina/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Minuta/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Godzina/ }));
    expect((await screen.findAllByRole("option")).length).toBeGreaterThan(0);
  });
});

describe("time choices", () => {
  it("offers only future hours and half-hour minutes today", () => {
    const choices = timeChoices(
      new Date(2026, 10, 28),
      new Date(2026, 10, 28, 10, 39),
    );
    expect(choices.hours[0]).toBe(11);
    expect(choices.hours).not.toContain(10);
    expect(choices.minutes(11)).toEqual(["00", "30"]);
  });

  it("allows all hours on a future day", () => {
    const choices = timeChoices(
      new Date(2026, 10, 29),
      new Date(2026, 10, 28, 10, 39),
    );
    expect(choices.hours).toHaveLength(24);
    expect(choices.minutes(0)).toEqual(["00", "30"]);
  });
});
