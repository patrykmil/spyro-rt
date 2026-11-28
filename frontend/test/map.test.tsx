import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { renderApp } from "./render";

function stubLocation(latitude: number, longitude: number) {
  const getCurrentPosition = vi.fn((success: PositionCallback) => {
    success({ coords: { latitude, longitude } } as GeolocationPosition);
  });
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
  return getCurrentPosition;
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "geolocation");
});

describe("charger map", () => {
  it("opens from panel 03 and asks for location only on the first map view", async () => {
    const geo = stubLocation(53.4808, -2.2426);
    renderApp(<Dashboard />);
    expect(screen.getByText("Calendar & map")).toBeInTheDocument();
    expect(geo).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));
    expect(await screen.findByLabelText("Charger map")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Calendar" }).parentElement
        ?.parentElement,
    ).toHaveClass("h-[28rem]");
    expect(geo).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(geo).toHaveBeenCalledTimes(1);
  });

  it("sorts chargers by distance and shows distances", async () => {
    stubLocation(53.4808, -2.2426);
    renderApp(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));

    expect(await screen.findByRole("button", { name: /Charger B · 0 km/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Charger A · 262/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /London - Westminster/ }));
    const options = await screen.findAllByRole("option");
    const labels = options.map((option) => option.textContent ?? "");
    expect(labels.findIndex((label) => label.includes("Charger B"))).toBeLessThan(
      labels.findIndex((label) => label.includes("Charger A")),
    );
    expect(labels.some((label) => /262/.test(label))).toBe(true);
  });

  it("keeps the map usable when the theme changes to dark", async () => {
    stubLocation(51.5007, -0.1246);
    renderApp(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));
    expect(await screen.findByLabelText("Charger map")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Toggle light/dark theme" }),
    );
    expect(screen.getByLabelText("Charger map")).toBeInTheDocument();
  });

  it("selects a charger from the map", async () => {
    stubLocation(51.5007, -0.1246);
    renderApp(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));

    fireEvent.click(
      await screen.findByRole("button", { name: /Charger B ·/ }),
    );
    expect(
      screen.getByRole("button", { name: /Manchester - City Centre/ }),
    ).toHaveTextContent("Charger B");
  });
});
