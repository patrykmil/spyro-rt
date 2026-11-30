"use client";

import * as React from "react";
import {
  RiBatteryChargeLine,
  RiCalendarScheduleLine,
  RiFlashlightLine,
  RiLeafLine,
  RiMapPinLine,
  RiTimeLine,
} from "@remixicon/react";
import { BOOKING_HORIZON_DAYS, type ChargingWindow } from "@spyrosoft/shared";
import { CalendarPanel } from "@/components/calendar-panel";
import { ChargingWindowPanel } from "@/components/charging-window-panel";
import { LocaleSwitcher, ThemeToggle } from "@/components/controls";
import { EnergyMixPanel } from "@/components/energy-mix-panel";
import { MapPanel } from "@/components/map-panel";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import {
  ReservationsPanel,
  type BookingPrefill,
} from "@/components/reservations-panel";
import { useI18n } from "@/lib/i18n";
import { requestLocation, useUserLocation } from "@/lib/location";
import { useChargers, useReservations } from "@/lib/queries";

export function Dashboard() {
  const { t, intlLocale } = useI18n();
  const zone = React.useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "",
  );
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [prefill, setPrefill] = React.useState<BookingPrefill | null>(null);
  const [chargerId, setChargerId] = React.useState<string>();
  const [start, setStart] = React.useState("");
  const [hours, setHours] = React.useState(1);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [view, setView] = React.useState<"calendar" | "map">("calendar");
  const chargers = useChargers();
  const reservations = useReservations();
  const location = useUserLocation();

  const draftChargerId = chargerId ?? chargers.data?.[0]?.id;
  const draftFrom = start ? Date.parse(start) : Number.NaN;
  const draftTo = draftFrom + hours * 3_600_000;
  const draftInvalid =
    Number.isFinite(draftFrom) &&
    (draftFrom < nowMs - 60_000 ||
      draftFrom > nowMs + BOOKING_HORIZON_DAYS * 86_400_000 ||
      (reservations.data ?? []).some(
        (item) =>
          item.chargerId === draftChargerId &&
          Date.parse(item.startsAt) < draftTo &&
          Date.parse(item.endsAt) > draftFrom,
      ));

  React.useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    if (view === "map") requestLocation();
  }, [view]);

  const clock = zone
    ? new Intl.DateTimeFormat(intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: zone,
      }).format(new Date())
    : "";

  function useWindow(window: ChargingWindow) {
    setStart(window.startsAt);
    setHours(window.hours);
    setPrefill({
      startsAt: window.startsAt,
      hours: window.hours,
      nonce: Date.now(),
    });
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center bg-emerald-600 text-white">
              <RiFlashlightLine className="size-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight">
                {t("appTitle")}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {zone ? (
              <span className="hidden text-[10px] text-muted-foreground tabular-nums sm:inline">
                {clock} · {zone}
              </span>
            ) : null}
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-3 p-3 sm:p-4 lg:grid-cols-12">
        <Panel
          index="01"
          title={t("panelMix")}
          icon={<RiLeafLine className="size-4" />}
          className="lg:col-span-7"
        >
          <EnergyMixPanel />
        </Panel>

        <Panel
          index="02"
          title={t("panelWindow")}
          icon={<RiTimeLine className="size-4" />}
          className="lg:col-span-5"
        >
          <ChargingWindowPanel onUse={useWindow} />
        </Panel>

        <Panel
          index="03"
          title={t("panelBooking")}
          icon={<RiBatteryChargeLine className="size-4" />}
          className="lg:col-span-5"
        >
          <ReservationsPanel
            key={prefill?.nonce ?? "initial"}
            prefill={prefill}
            selectedChargerId={chargerId}
            onChargerChange={setChargerId}
            start={start}
            onStartChange={setStart}
            hours={hours}
            onHoursChange={setHours}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            draftInvalid={draftInvalid}
            onOpenMap={() => setView("map")}
          />
        </Panel>

        <Panel
          index="04"
          title={t("panelCalendar")}
          icon={
            view === "map" ? (
              <RiMapPinLine className="size-4" role="img" aria-label={t("mapTab")} />
            ) : (
              <RiCalendarScheduleLine
                className="size-4"
                role="img"
                aria-label={t("calendarTab")}
              />
            )
          }
          className="lg:col-span-7"
        >
          <div className="flex h-[28rem] flex-col md:h-[34rem]">
            <div className="mb-3 flex gap-1.5">
              <Button
                type="button"
                size="xs"
                variant={view === "calendar" ? "default" : "outline"}
                onClick={() => setView("calendar")}
              >
                {t("calendarTab")}
              </Button>
              <Button
                type="button"
                size="xs"
                variant={view === "map" ? "default" : "outline"}
                onClick={() => setView("map")}
              >
                {t("mapTab")}
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              {view === "map" ? (
                <MapPanel
                  chargers={chargers.data ?? []}
                  selectedId={chargerId ?? chargers.data?.[0]?.id}
                  location={location}
                  onSelect={setChargerId}
                />
              ) : (
                <CalendarPanel
                  draft={{ chargerId, start, hours }}
                  hoveredId={hoveredId}
                  onHover={setHoveredId}
                  draftInvalid={draftInvalid}
                />
              )}
            </div>
          </div>
        </Panel>
      </main>

      <footer className="border-t px-4 py-2 text-center text-[10px] text-muted-foreground">
        {t("dataSource")}
      </footer>
    </div>
  );
}
