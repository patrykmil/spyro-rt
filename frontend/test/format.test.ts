import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  formatTime,
  minInputValue,
  reservationRange,
  uniqueChargerCodes,
} from "@/lib/format";

describe("time formatting", () => {
  it("uses a 24-hour clock in both locales", () => {
    const midnight = "2026-11-28T00:05:00Z";
    for (const locale of ["pl-PL", "en-GB"]) {
      expect(formatTime(midnight, locale)).not.toMatch(/AM|PM/i);
      expect(formatDateTime(midnight, locale)).not.toMatch(/AM|PM/i);
      expect(formatTime(midnight, locale)).toMatch(/^\d{2}:\d{2}$/);
    }
  });

  it("keeps the datetime-local step base on a half-hour boundary", () => {
    expect(minInputValue()).toMatch(/T\d{2}:(00|30)$/);
  });

  it("queries reservations for the full seven-day booking horizon", () => {
    const { from, to } = reservationRange();
    const end = new Date(from);
    end.setDate(end.getDate() + 7);
    expect(new Date(to)).toEqual(end);
  });
});

describe("charger codes", () => {
  it("uses initials for distinct names", () => {
    const codes = uniqueChargerCodes([
      { id: "1", name: "Charger A" },
      { id: "2", name: "Extra F" },
      { id: "3", name: "London — Shoreditch" },
    ]);
    expect([...codes.values()]).toEqual(["CA", "EF", "LS"]);
  });

  it("never produces collisions, even for identical names", () => {
    const chargers = [
      { id: "1", name: "Charger A" },
      { id: "2", name: "Charger A" },
      { id: "3", name: "Charger A" },
      { id: "4", name: "Charger AB" },
    ];
    const codes = uniqueChargerCodes(chargers);
    const values = [...codes.values()];
    expect(values).toHaveLength(chargers.length);
    expect(new Set(values).size).toBe(chargers.length);
  });
});
