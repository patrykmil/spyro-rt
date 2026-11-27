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

  it("requires clientId when cancelling", async () => {
    const response = await app.request(
      "/api/reservations/11111111-1111-4111-8111-111111111111",
      { method: "DELETE" },
    );
    expect(response.status).toBe(400);
  });
});
