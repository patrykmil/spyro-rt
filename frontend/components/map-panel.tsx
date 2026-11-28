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

const TILES = {
  light: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 20,
  },
} as const;

type MapPanelProps = {
  chargers: Charger[];
  selectedId?: string;
  location: LocationState;
  onSelect: (id: string) => void;
};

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
  const fitted = React.useRef(false);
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

  React.useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !host.current || map.current) return;
      leaflet.current = L;
      const instance = L.map(host.current, { scrollWheelZoom: false }).setView(
        [53.4, -2.5],
        5,
      );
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

    if (!fitted.current && chargers.length) {
      fitted.current = true;
      const points: [number, number][] = chargers.map((charger) => [
        charger.latitude,
        charger.longitude,
      ]);
      if (origin) points.push([origin.latitude, origin.longitude]);
      instance.fitBounds(L.latLngBounds(points), { padding: [24, 24] });
    }
  }, [ready, chargers, selectedId, origin, onSelect, t, intlLocale]);

  React.useEffect(() => {
    const L = leaflet.current;
    const instance = map.current;
    if (!ready || !L || !instance) return;
    const config = resolvedTheme === "dark" ? TILES.dark : TILES.light;
    tiles.current = L.tileLayer(config.url, config).addTo(instance);
    return () => {
      tiles.current?.remove();
      tiles.current = null;
    };
  }, [ready, resolvedTheme]);

  React.useEffect(() => {
    if (ready && origin) map.current?.setView([origin.latitude, origin.longitude], 6);
  }, [ready, origin]);

  return (
    <div className="flex h-full flex-col gap-2">
      <div
        ref={host}
        aria-label={t("mapLabel")}
        className="min-h-0 w-full flex-1 border bg-muted"
      />
      <ul className="grid gap-1 sm:grid-cols-3">
        {chargers.map((charger) => (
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
      <p className="text-[10px] text-muted-foreground">{t("mapHint")}</p>
    </div>
  );
}
