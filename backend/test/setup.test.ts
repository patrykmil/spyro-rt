import { describe, expect, it } from "vitest";
import { app } from "../src/app";

describe("API setup", () => {
  it("responds to health", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("publishes the OpenAPI spec with the health route", async () => {
    const res = await app.request("/api/openapi.json");
    const doc = (await res.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.paths["/api/health"]).toBeDefined();
  });
});
