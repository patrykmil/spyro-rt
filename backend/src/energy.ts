import { CLEAN_FUELS } from "@spyrosoft/shared";

export type GenerationSlot = {
  from: string;
  to: string;
  generationmix: { fuel: string; perc: number }[];
};

type Window = {
  startsAt: string;
  endsAt: string;
  hours: number;
  cleanShare: number;
  slots: number;
};

const API_URL = "https://api.carbonintensity.org.uk/generation";
const SLOT_MS = 30 * 60_000;
const CACHE_MS = 15 * 60_000;
const FUELS = [...CLEAN_FUELS, "gas", "coal", "imports", "other"];

let cache: { key: string; at: number; slots: GenerationSlot[] } | undefined;

const round = (value: number) => Math.round(value * 10) / 10;
const apiDate = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, "Z");

export function londonDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function cleanShare(slot: GenerationSlot): number {
  return slot.generationmix
    .filter((entry) => (CLEAN_FUELS as readonly string[]).includes(entry.fuel))
    .reduce((sum, entry) => sum + entry.perc, 0);
}

export async function fetchGeneration(
  from: Date,
  to: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<GenerationSlot[]> {
  const key = `${apiDate(from)}/${apiDate(to)}`;
  if (cache && cache.key === key && Date.now() - cache.at < CACHE_MS) {
    return cache.slots;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = (await fetchImpl(`${API_URL}/${key}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      })) as unknown as {
        ok: boolean;
        status: number;
        json(): Promise<unknown>;
      };
      if (!response.ok) throw new Error(`Carbon Intensity API: ${response.status}`);
      const body = (await response.json()) as { data?: GenerationSlot[] };
      const slots = (body.data ?? [])
        .filter(
          (slot) =>
            Date.parse(slot.from) >= from.getTime() &&
            Date.parse(slot.to) <= to.getTime(),
        )
        .sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
      cache = { key, at: Date.now(), slots };
      return slots;
    } catch (error) {
      if (attempt === 1) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  return [];
}

export function summarizeMix(slots: GenerationSlot[], dates: string[]) {
  return dates.map((date) => {
    const daySlots = slots.filter(
      (slot) => londonDate(new Date(slot.from)) === date,
    );
    const totals = new Map(FUELS.map((fuel) => [fuel, 0]));
    for (const slot of daySlots) {
      for (const entry of slot.generationmix) {
        totals.set(entry.fuel, (totals.get(entry.fuel) ?? 0) + entry.perc);
      }
    }
    const mix = Object.fromEntries(
      [...totals].map(([fuel, total]) => [
        fuel,
        round(daySlots.length ? total / daySlots.length : 0),
      ]),
    );
    return {
      date,
      intervals: daySlots.length,
      expectedIntervals: 48,
      cleanShare: round(
        CLEAN_FUELS.reduce((sum, fuel) => sum + (mix[fuel] ?? 0), 0),
      ),
      mix,
    };
  });
}

export function findChargingWindow(
  slots: GenerationSlot[],
  hours: number,
  now = new Date(),
): Window | null {
  const earliest = Math.ceil(now.getTime() / SLOT_MS) * SLOT_MS;
  const latest = now.getTime() + 48 * 60 * 60_000;
  const usable = slots.filter(
    (slot) =>
      Date.parse(slot.from) >= earliest && Date.parse(slot.to) <= latest,
  );
  const needed = hours * 2;
  let best: { score: number; window: GenerationSlot[] } | undefined;

  for (let i = 0; i + needed <= usable.length; i++) {
    const window = usable.slice(i, i + needed);
    if (
      window.some(
        (slot, index) =>
          index > 0 && Date.parse(slot.from) !== Date.parse(window[index - 1]!.to),
      )
    ) {
      continue;
    }
    const score = window.reduce((sum, slot) => sum + cleanShare(slot), 0) / needed;
    if (!best || score > best.score + 1e-9) best = { score, window };
  }
  if (!best) return null;

  return {
    startsAt: best.window[0]!.from,
    endsAt: best.window[needed - 1]!.to,
    hours,
    cleanShare: round(best.score),
    slots: needed,
  };
}
