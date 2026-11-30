import { BOOKING_HORIZON_DAYS } from "@spyrosoft/shared";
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

function codeAt(name: string, level: number): string {
  const words = name
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""));
  if (!words.length) return "CH";
  if (words.length === 1) return words[0]!.slice(0, 2 + level).toUpperCase();
  const first = words[0]!;
  const second = words[1]!;
  if (level === 0) return `${first[0]}${second[0]}`.toUpperCase();
  if (level === 1) return `${first.slice(0, 2)}${second[0]}`.toUpperCase();
  if (level === 2) return `${first.slice(0, 3)}${second.slice(0, 2)}`.toUpperCase();
  return `${first.slice(0, 4)}${second.slice(0, 3)}`.toUpperCase();
}

export function uniqueChargerCodes(
  chargers: { id: string; name: string }[],
): Map<string, string> {
  const assigned = new Map<string, string>();
  let pending = chargers;
  for (let level = 0; level < 4 && pending.length; level++) {
    const counts = new Map<string, number>();
    for (const charger of pending) {
      const code = codeAt(charger.name, level);
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    const resolved = pending.filter(
      (charger) => counts.get(codeAt(charger.name, level)) === 1,
    );
    for (const charger of resolved) assigned.set(charger.id, codeAt(charger.name, level));
    pending = pending.filter((charger) => !assigned.has(charger.id));
  }
  const used = new Set(assigned.values());
  for (const charger of pending) {
    const base = codeAt(charger.name, 3);
    let suffix = 1;
    let code = `${base}${suffix}`;
    while (used.has(code)) code = `${base}${++suffix}`;
    used.add(code);
    assigned.set(charger.id, code);
  }
  return assigned;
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
  to.setDate(to.getDate() + BOOKING_HORIZON_DAYS);
  return { from: from.toISOString(), to: to.toISOString() };
}
