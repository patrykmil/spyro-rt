import { describe, expect, it } from "vitest";
import { formatDateTime, formatTime, minInputValue } from "@/lib/format";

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
});
