import type { Charger, Reservation } from "@spyrosoft/shared";

type ExportRow = { reservation: Reservation; charger?: Charger };

function chargerFor(row: ExportRow, fallback: string) {
  return row.charger?.name ?? fallback;
}

export function toCsv(rows: ExportRow[]): string {
  const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = [
    "start,end,charger,location,connector,power_kw",
    ...rows.map((row) =>
      [
        cell(row.reservation.startsAt),
        cell(row.reservation.endsAt),
        cell(chargerFor(row, row.reservation.chargerId)),
        cell(row.charger?.location ?? ""),
        cell(row.charger?.connector ?? ""),
        cell(String(row.charger?.powerKw ?? "")),
      ].join(","),
    ),
  ];
  return `${lines.join("\r\n")}\r\n`;
}

function icsDate(value: string): string {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

export function toIcs(rows: ExportRow[]): string {
  const events = rows.flatMap((row) => {
    const name = chargerFor(row, row.reservation.chargerId);
    return [
      "BEGIN:VEVENT",
      `UID:${row.reservation.id}@green-charging`,
      `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(row.reservation.startsAt)}`,
      `DTEND:${icsDate(row.reservation.endsAt)}`,
      `SUMMARY:${icsText(`Green Charging — ${name}`)}`,
      `LOCATION:${icsText(row.charger?.location ?? "")}`,
      `DESCRIPTION:${icsText(`${row.charger?.connector ?? ""} · ${row.charger?.powerKw ?? ""} kW`)}`,
      "END:VEVENT",
    ];
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Green Charging//Reservations//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function googleCalendarUrl(row: ExportRow): string {
  const name = chargerFor(row, row.reservation.chargerId);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Green Charging — ${name}`,
    dates: `${icsDate(row.reservation.startsAt)}/${icsDate(row.reservation.endsAt)}`,
    details: `${row.charger?.connector ?? ""} · ${row.charger?.powerKw ?? ""} kW`,
    location: row.charger?.location ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function downloadText(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
