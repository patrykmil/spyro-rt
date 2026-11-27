import { describe, expect, it } from "vitest";
import {
  findChargingWindow,
  londonDate,
  summarizeMix,
  type GenerationSlot,
} from "../src/energy";

const slot = (from: string, clean: number): GenerationSlot => ({
  from,
  to: new Date(Date.parse(from) + 30 * 60_000).toISOString().slice(0, 16) + "Z",
  generationmix: [
    { fuel: "wind", perc: clean },
    { fuel: "gas", perc: 100 - clean },
  ],
});

describe("findChargingWindow", () => {
  const now = new Date("2026-11-27T09:00Z");

  it("picks the cleanest complete window", () => {
    const slots = [
      slot("2026-11-27T10:00Z", 10),
      slot("2026-11-27T10:30Z", 80),
      slot("2026-11-27T11:00Z", 30),
      slot("2026-11-27T11:30Z", 20),
    ];
    expect(findChargingWindow(slots, 1, now)).toMatchObject({
      startsAt: "2026-11-27T10:30Z",
      endsAt: "2026-11-27T11:30Z",
      cleanShare: 55,
      slots: 2,
    });
  });

  it("crosses midnight", () => {
    const slots = [
      slot("2026-11-27T23:30Z", 90),
      slot("2026-11-28T00:00Z", 90),
      slot("2026-11-28T00:30Z", 10),
    ];
    expect(findChargingWindow(slots, 1, now)).toMatchObject({
      startsAt: "2026-11-27T23:30Z",
      endsAt: "2026-11-28T00:30Z",
    });
  });

  it("rejects gaps in data", () => {
    const slots = [
      slot("2026-11-27T10:00Z", 90),
      slot("2026-11-27T10:30Z", 90),
      slot("2026-11-27T11:30Z", 90),
      slot("2026-11-27T12:00Z", 90),
    ];
    expect(findChargingWindow(slots, 2, now)).toBeNull();
  });
});

describe("summarizeMix", () => {
  it("calculates clean share grouped by Europe/London date", () => {
    const slots = [slot("2026-11-27T12:00Z", 60)];
    const date = londonDate(new Date("2026-11-27T12:00Z"));
    expect(date).toBe("2026-11-27");
    expect(summarizeMix(slots, [date])).toEqual([
      {
        date: "2026-11-27",
        intervals: 1,
        expectedIntervals: 48,
        cleanShare: 60,
        mix: {
          biomass: 0,
          hydro: 0,
          nuclear: 0,
          solar: 0,
          wind: 60,
          gas: 40,
          coal: 0,
          imports: 0,
          other: 0,
        },
      },
    ]);
  });
});
