import type { Charger, Reservation } from "@spyrosoft/shared";
import { describe, expect, it } from "vitest";
import { googleCalendarUrl, toCsv, toIcs } from "@/lib/export";

const charger: Charger = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Charger A",
  location: "London, Westminster",
  connector: "CCS",
  powerKw: 22,
  latitude: 51.5007,
  longitude: -0.1246,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const reservation: Reservation = {
  id: "55555555-5555-4555-8555-555555555555",
  chargerId: charger.id,
  clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  startsAt: "2026-11-29T09:00:00.000Z",
  endsAt: "2026-11-29T10:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const row = { reservation, charger };

describe("reservation export", () => {
  it("writes quoted CSV cells with the charger details", () => {
    const csv = toCsv([row]);
    expect(csv.split("\r\n")[0]).toBe(
      "start,end,charger,location,connector,power_kw",
    );
    expect(csv).toContain('"2026-11-29T09:00:00.000Z"');
    expect(csv).toContain('"London, Westminster"');
    expect(csv).toContain('"22"');
  });

  it("escapes quotes in CSV values", () => {
    const csv = toCsv([{ ...row, charger: { ...charger, name: 'A "fast" one' } }]);
    expect(csv).toContain('"A ""fast"" one"');
  });

  it("writes a CRLF ICS calendar with UTC times", () => {
    const ics = toIcs([row]);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261129T090000Z\r\n");
    expect(ics).toContain("DTEND:20261129T100000Z\r\n");
    expect(ics).toContain(`UID:${reservation.id}@green-charging\r\n`);
    expect(ics).toContain("SUMMARY:Green Charging — Charger A\r\n");
    expect(ics).toContain("LOCATION:London\\, Westminster\r\n");
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });

  it("builds a Google Calendar template link", () => {
    const url = new URL(googleCalendarUrl(row));
    expect(url.origin + url.pathname).toBe(
      "https://calendar.google.com/calendar/render",
    );
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe(
      "20261129T090000Z/20261129T100000Z",
    );
    expect(url.searchParams.get("text")).toBe("Green Charging — Charger A");
    expect(url.searchParams.get("location")).toBe("London, Westminster");
  });
});
