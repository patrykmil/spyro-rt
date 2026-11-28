import type { TranslationKey } from "@/lib/i18n";

export const fuelKeys: Record<string, TranslationKey> = {
  biomass: "fuelBiomass",
  hydro: "fuelHydro",
  nuclear: "fuelNuclear",
  solar: "fuelSolar",
  wind: "fuelWind",
  gas: "fuelGas",
  coal: "fuelCoal",
  imports: "fuelImports",
  other: "fuelOther",
};

export const fuelColors: Record<string, string> = {
  biomass: "#65a30d",
  hydro: "#0284c7",
  nuclear: "#7c3aed",
  solar: "#f59e0b",
  wind: "#10b981",
  gas: "#f97316",
  coal: "#52525b",
  imports: "#a16207",
  other: "#94a3b8",
};

export function formatDate(
  value: string | Date,
  intlLocale: string,
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" },
): string {
  return new Intl.DateTimeFormat(intlLocale, options).format(new Date(value));
}

export function formatTime(value: string | Date, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

export function formatDateTime(value: string | Date, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

export function formatPercent(value: number, intlLocale: string): string {
  return new Intl.NumberFormat(intlLocale, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / 100);
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

type Coordinates = { latitude: number; longitude: number };

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number, intlLocale: string): string {
  return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 }).format(km)} km`;
}

export function toInputValue(value: string | Date): string {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function minInputValue(): string {
  const date = new Date();
  date.setSeconds(0, 0);
  date.setMinutes(date.getMinutes() < 30 ? 0 : 30);
  return toInputValue(date);
}

export function reservationRange(): { from: string; to: string } {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 3);
  return { from: from.toISOString(), to: to.toISOString() };
}
