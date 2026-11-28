import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { renderApp } from "./render";

describe("dashboard", () => {
  it("shows the current time and timezone without a bordered badge", async () => {
    renderApp(<Dashboard />);

    const clock = await screen.findByText(/^\d{2}:\d{2} · \S+$/);
    expect(clock.tagName).toBe("SPAN");
    expect(clock).not.toHaveClass("border");
  });
});
