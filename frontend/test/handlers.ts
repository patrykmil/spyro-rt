import { http, HttpResponse } from "msw";
import type { Reservation } from "@spyrosoft/shared";

export const TEST_CLIENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const OTHER_CLIENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const TEST_CHARGER_ID = "11111111-1111-4111-8111-111111111111";
export const OTHER_CHARGER_ID = "22222222-2222-4222-8222-222222222222";

const chargers = [
  {
    id: TEST_CHARGER_ID,
    name: "Charger A",
    location: "London - Westminster",
    connector: "CCS",
    powerKw: 22,
    latitude: 51.5007,
    longitude: -0.1246,
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: OTHER_CHARGER_ID,
    name: "Charger B",
    location: "Manchester - City Centre",
    connector: "CCS",
    powerKw: 50,
    latitude: 53.4808,
    longitude: -2.2426,
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Charger C",
    location: "Bristol - Harbourside",
    connector: "Type 2",
    powerKw: 22,
    latitude: 51.4495,
    longitude: -2.5978,
    createdAt: "2026-01-01T00:00:00Z",
  },
];

function atDay(offsetDays: number, hour: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function makeReservation(
  id: string,
  chargerId: string,
  clientId: string,
  offsetDays: number,
  hour: number,
): Reservation {
  return {
    id,
    chargerId,
    clientId,
    startsAt: atDay(offsetDays, hour),
    endsAt: atDay(offsetDays, hour + 1),
    createdAt: "2026-01-01T00:00:00Z",
  };
}

export const state = {
  reservations: [] as Reservation[],
  windowHours: [] as number[],
  busy: false,
};

export function resetState() {
  state.reservations = [
    makeReservation(
      "33333333-3333-4333-8333-333333333333",
      TEST_CHARGER_ID,
      TEST_CLIENT_ID,
      0,
      9,
    ),
    makeReservation(
      "44444444-4444-4444-8444-444444444444",
      OTHER_CHARGER_ID,
      OTHER_CLIENT_ID,
      1,
      14,
    ),
  ];
  state.windowHours = [];
  state.busy = false;
}

function mixDate(offsetDays: number) {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

export const handlers = [
  http.get("*/api/chargers", () => HttpResponse.json(chargers)),

  http.get("*/api/energy/mix", ({ request }) => {
    const days = Number(new URL(request.url).searchParams.get("days") ?? 3);
    return HttpResponse.json({
      days: Array.from({ length: days }, (_, index) => ({
        date: mixDate(index),
        intervals: index === 2 ? 39 : 48,
        expectedIntervals: 48,
        cleanShare: [40, 65, 55][index] ?? 50,
        mix: {
          wind: 30,
          nuclear: 20,
          solar: 5,
          hydro: 2,
          biomass: 8,
          gas: 30,
          imports: 5,
        },
      })),
    });
  }),

  http.get("*/api/energy/charging-window", ({ request }) => {
    const hours = Number(new URL(request.url).searchParams.get("hours"));
    state.windowHours.push(hours);
    if (hours === 6) {
      return HttpResponse.json(
        {
          error: {
            code: "NO_COMPLETE_WINDOW",
            message: "No complete window in the available data",
          },
        },
        { status: 422 },
      );
    }
    const start = new Date();
    start.setHours(start.getHours() + 1, 0, 0, 0);
    const end = new Date(start.getTime() + hours * 3_600_000);
    return HttpResponse.json({
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      hours,
      cleanShare: 82.1,
      slots: hours * 2,
    });
  }),

  http.get("*/api/reservations", ({ request }) => {
    const clientId = new URL(request.url).searchParams.get("clientId");
    const rows = clientId
      ? state.reservations.filter((item) => item.clientId === clientId)
      : state.reservations;
    return HttpResponse.json(rows);
  }),

  http.post("*/api/reservations", async ({ request }) => {
    const body = (await request.json()) as Omit<Reservation, "id" | "createdAt">;
    if (state.busy) {
      return HttpResponse.json(
        {
          error: {
            code: "CHARGER_BUSY",
            message: "Charger is already booked for this period",
          },
        },
        { status: 409 },
      );
    }
    const reservation: Reservation = {
      ...body,
      id: "55555555-5555-4555-8555-555555555555",
      createdAt: "2026-01-01T00:00:00Z",
    };
    state.reservations.push(reservation);
    return HttpResponse.json(reservation, { status: 201 });
  }),

  http.delete("*/api/reservations/:id", ({ params, request }) => {
    const clientId = new URL(request.url).searchParams.get("clientId");
    const id = String(params.id);
    const reservation = state.reservations.find((item) => item.id === id);
    if (!reservation || reservation.clientId !== clientId) {
      return HttpResponse.json(
        {
          error: {
            code: "RESERVATION_NOT_FOUND",
            message: "Reservation not found",
          },
        },
        { status: 404 },
      );
    }
    state.reservations = state.reservations.filter((item) => item.id !== id);
    return new HttpResponse(null, { status: 204 });
  }),
];
