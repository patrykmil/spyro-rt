import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { Charger } from "@spyrosoft/shared";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "@/components/dashboard";
import { fitCoordinates } from "@/components/map-panel";
import { renderApp } from "./render";
import { server } from "./server";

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
    expect(screen.getByLabelText("Charger map")).toHaveAttribute("tabindex", "0");
    expect(
      screen.queryByText(/Click a charger marker/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Calendar" }).parentElement
        ?.parentElement,
    ).toHaveClass("h-[28rem]");
    expect(geo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("img", { name: "Map" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));
    expect(screen.getByRole("img", { name: "Calendar" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(geo).toHaveBeenCalledTimes(1);
  });

  it("zooms on mouse wheel over the map without clicking", async () => {
    stubLocation(53.4808, -2.2426);
    renderApp(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));

    const mapEl = await screen.findByLabelText("Charger map");
    await waitFor(() => expect(mapEl).toHaveClass("leaflet-container"));
    // delta 0 keeps Leaflet from scheduling a real zoom in jsdom; the handler
    // still intercepts the wheel event, which is what "hover to zoom" needs.
    const wheel = new WheelEvent("wheel", {
      deltaY: 0,
      bubbles: true,
      cancelable: true,
    });
    expect(mapEl.dispatchEvent(wheel)).toBe(false);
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

  it("shows only the three nearest chargers under the map", async () => {
    stubLocation(53.4808, -2.2426);
    server.use(
      http.get("*/api/chargers", () =>
        HttpResponse.json([
          {
            id: "11111111-1111-4111-8111-111111111111",
            name: "Charger A",
            location: "London",
            connector: "CCS",
            powerKw: 22,
            latitude: 51.5007,
            longitude: -0.1246,
          },
          {
            id: "22222222-2222-4222-8222-222222222222",
            name: "Charger B",
            location: "Manchester",
            connector: "CCS",
            powerKw: 50,
            latitude: 53.4808,
            longitude: -2.2426,
          },
          {
            id: "33333333-3333-4333-8333-333333333333",
            name: "Charger C",
            location: "Bristol",
            connector: "Type 2",
            powerKw: 22,
            latitude: 51.4495,
            longitude: -2.5978,
          },
          {
            id: "44444444-4444-4444-8444-444444444444",
            name: "Charger D",
            location: "Edinburgh",
            connector: "CCS",
            powerKw: 50,
            latitude: 55.9533,
            longitude: -3.1883,
          },
        ]),
      ),
    );
    renderApp(<Dashboard />);
    fireEvent.click(screen.getByRole("button", { name: "Choose on map" }));

    const buttons = await screen.findAllByRole("button", {
      name: /^Charger [A-D] ·/,
    });
    expect(buttons).toHaveLength(3);
    expect(
      buttons.map((button) => button.textContent?.split(" ")[1]),
    ).toEqual(["B", "C", "A"]);
    expect(screen.queryByRole("button", { name: /Charger D ·/ })).toBeNull();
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

describe("initial map framing", () => {
  const chargers: Charger[] = [
    ["11111111-1111-4111-8111-111111111111", "Charger A", 51.5007, -0.1246],
    ["22222222-2222-4222-8222-222222222222", "Charger B", 53.4808, -2.2426],
    ["33333333-3333-4333-8333-333333333333", "Charger C", 51.4495, -2.5978],
    ["44444444-4444-4444-8444-444444444444", "Charger D", 55.9533, -3.1883],
  ].map(([id, name, latitude, longitude]) => ({
    id: String(id),
    name: String(name),
    location: "UK",
    connector: "CCS",
    powerKw: 22,
    latitude: Number(latitude),
    longitude: Number(longitude),
    createdAt: "2026-01-01T00:00:00Z",
  }));

  it("frames the user location with the three closest chargers", () => {
    const points = fitCoordinates(chargers, {
      latitude: 53.4808,
      longitude: -2.2426,
    });
    expect(points).toHaveLength(4);
    expect(points[0]).toEqual([53.4808, -2.2426]);
    expect(points).toContainEqual([51.4495, -2.5978]);
    expect(points).not.toContainEqual([55.9533, -3.1883]);
  });

  it("frames all chargers when there is no location", () => {
    expect(fitCoordinates(chargers, null)).toHaveLength(4);
  });
});
