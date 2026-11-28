"use client";

import * as React from "react";
import type { Charger } from "@spyrosoft/shared";
import type { CircleMarker, Map as LeafletMap, TileLayer } from "leaflet";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import type { LocationState } from "@/lib/location";
import { distanceKm, formatDistance } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

type Leaflet = typeof import("leaflet");

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

type MapPanelProps = {
  chargers: Charger[];
  selectedId?: string;
  location: LocationState;
  onSelect: (id: string) => void;
};

type Coordinates = { latitude: number; longitude: number };

export function fitCoordinates(
  chargers: Charger[],
  origin: Coordinates | null,
): [number, number][] {
  if (!chargers.length) return [];
  if (!origin) {
    return chargers.map((charger) => [charger.latitude, charger.longitude] as [number, number]);
  }
  const closest = [...chargers]
    .sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b))
    .slice(0, 3);
  return [
    [origin.latitude, origin.longitude],
    ...closest.map((charger) => [charger.latitude, charger.longitude] as [number, number]),
  ];
}

export function MapPanel({
  chargers,
  selectedId,
  location,
  onSelect,
}: MapPanelProps) {
  const { t, intlLocale } = useI18n();
  const { resolvedTheme } = useTheme();
  const host = React.useRef<HTMLDivElement>(null);
  const leaflet = React.useRef<Leaflet | null>(null);
  const map = React.useRef<LeafletMap | null>(null);
  const tiles = React.useRef<TileLayer | null>(null);
  const markers = React.useRef<CircleMarker[]>([]);
  const fittedWith = React.useRef<"all" | "location" | null>(null);
  const [ready, setReady] = React.useState(false);

  const origin = React.useMemo(
    () =>
      location.status === "granted" &&
      typeof location.latitude === "number" &&
      typeof location.longitude === "number"
        ? { latitude: location.latitude, longitude: location.longitude }
        : null,
    [location],
  );

  const nearest = React.useMemo(() => {
    const list = [...chargers];
    return origin
      ? list.sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b))
      : list;
  }, [chargers, origin]);

  React.useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !host.current || map.current) return;
      leaflet.current = L;
      const instance = L.map(host.current).setView([53.4, -2.5], 5);
      map.current = instance;
      setReady(true);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      leaflet.current = null;
      markers.current = [];
    };
  }, []);

  React.useEffect(() => {
    const L = leaflet.current;
    const instance = map.current;
    if (!ready || !L || !instance) return;

    for (const marker of markers.current) marker.remove();
    markers.current = [];

    for (const charger of chargers) {
      const active = charger.id === selectedId;
      const label = `${charger.name} · ${charger.location}${origin ? ` · ${formatDistance(distanceKm(origin, charger), intlLocale)}` : ""}`;
      markers.current.push(
        L.circleMarker([charger.latitude, charger.longitude], {
          radius: active ? 10 : 7,
          color: active ? "#059669" : "#0f766e",
          weight: 2,
          fillColor: active ? "#10b981" : "#14b8a6",
          fillOpacity: 0.85,
        })
          .addTo(instance)
          .bindTooltip(label)
          .on("click", () => onSelect(charger.id)),
      );
    }

    if (origin) {
      markers.current.push(
        L.circleMarker([origin.latitude, origin.longitude], {
          radius: 7,
          color: "#0284c7",
          weight: 2,
          fillColor: "#38bdf8",
          fillOpacity: 0.9,
        })
          .addTo(instance)
          .bindTooltip(t("yourLocation")),
      );
    }

    const points = fitCoordinates(chargers, origin);
    const fitKey = origin ? "location" : "all";
    if (points.length && fittedWith.current !== fitKey) {
      fittedWith.current = fitKey;
      instance.fitBounds(L.latLngBounds(points), {
        padding: [32, 32],
        maxZoom: 12,
      });
    }
  }, [ready, chargers, selectedId, origin, onSelect, t, intlLocale]);

  React.useEffect(() => {
    const L = leaflet.current;
    const instance = map.current;
    if (!ready || !L || !instance) return;
    tiles.current = L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: TILE_ATTRIBUTION,
      className: resolvedTheme === "dark" ? "dark-map-tiles" : "",
    }).addTo(instance);
    return () => {
      tiles.current?.remove();
      tiles.current = null;
    };
  }, [ready, resolvedTheme]);

  return (
    <div className="flex h-full flex-col gap-2">
      <div
        ref={host}
        tabIndex={0}
        aria-label={t("mapLabel")}
        className="min-h-0 w-full flex-1 border bg-muted"
      />
      <ul className="grid gap-1 sm:grid-cols-3">
        {nearest.slice(0, 3).map((charger) => (
          <li key={charger.id}>
            <Button
              type="button"
              size="xs"
              variant={charger.id === selectedId ? "default" : "outline"}
              className="w-full justify-start"
              onClick={() => onSelect(charger.id)}
            >
              {charger.name}
              {origin
                ? ` · ${formatDistance(distanceKm(origin, charger), intlLocale)}`
                : ""}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
