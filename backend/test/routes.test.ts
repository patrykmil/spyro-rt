import { describe, expect, it } from "vitest";
import { app } from "../src/app";

describe("request validation", () => {
  it("rejects hours outside 1-6", async () => {
    const response = await app.request("/api/energy/charging-window?hours=7");
    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      error: { code: string; details?: unknown[] };
    };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.length).toBeGreaterThan(0);
  });

  it("rejects an invalid POST body", async () => {
    const response = await app.request("/api/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chargerId: "not-a-uuid" }),
    });
    expect(response.status).toBe(400);
  });

  it("rejects a start more than 7 days ahead", async () => {
    const startsAt = new Date(Date.now() + 8 * 86_400_000);
    const response = await app.request("/api/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chargerId: "11111111-1111-4111-8111-111111111111",
        clientId: "22222222-2222-4222-8222-222222222222",
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + 3_600_000).toISOString(),
      }),
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("requires clientId when cancelling", async () => {
    const response = await app.request(
      "/api/reservations/11111111-1111-4111-8111-111111111111",
      { method: "DELETE" },
    );
    expect(response.status).toBe(400);
  });
});
