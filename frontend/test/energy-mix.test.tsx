import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LocaleSwitcher } from "@/components/controls";
import { EnergyMixPanel } from "@/components/energy-mix-panel";
import pl from "@/locales/pl.json";
import { renderApp } from "./render";

describe("energy mix", () => {
  it("renders three days, marks the cleanest and warns about partial data", async () => {
    renderApp(<EnergyMixPanel />);

    expect(await screen.findByText("Cleanest day")).toBeInTheDocument();
    expect(screen.getByText("65%")).toBeInTheDocument();
    expect(
      screen.getByText("Partial forecast: 39 of 48 intervals"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("40%").length).toBeGreaterThan(0);
  });

  it("switches labels to Polish", async () => {
    renderApp(
      <>
        <LocaleSwitcher />
        <EnergyMixPanel />
      </>,
    );

    fireEvent.click(screen.getByRole("button", { name: "PL" }));

    expect(await screen.findByText(pl.bestDay)).toBeInTheDocument();
    expect(
      screen.getByText(
        pl.partialForecast.replace("{have}", "39").replace("{total}", "48"),
      ),
    ).toBeInTheDocument();
  });
});
