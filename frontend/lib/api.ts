import type {
  Charger,
  ChargingWindow,
  DayMix,
  Reservation,
  ReservationInput,
} from "@spyrosoft/shared";

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: init?.body
      ? { "content-type": "application/json", ...init.headers }
      : init?.headers,
  });

  if (!response.ok) {
    let code = "UNKNOWN";
    let message = "Request failed";
    try {
      const body = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // Keep the fallback when the error body is not JSON.
    }
    throw new ApiError(code, response.status, message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  chargers: () => request<Charger[]>("/api/chargers"),
  mix: (days = 3) =>
    request<{ days: DayMix[] }>(`/api/energy/mix?days=${days}`),
  chargingWindow: (hours: number) =>
    request<ChargingWindow>(`/api/energy/charging-window?hours=${hours}`),
  reservations: (from: string, to: string, clientId?: string) =>
    request<Reservation[]>(
      `/api/reservations?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ""}`,
    ),
  createReservation: (input: ReservationInput) =>
    request<Reservation>("/api/reservations", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  cancelReservation: (id: string, clientId: string) =>
    request<void>(
      `/api/reservations/${encodeURIComponent(id)}?clientId=${encodeURIComponent(clientId)}`,
      { method: "DELETE" },
    ),
};
