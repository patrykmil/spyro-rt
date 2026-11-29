import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import vercelHandler from "../src/index";

describe("API setup", () => {
  it("responds to health", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("serves health through the Vercel entrypoint", async () => {
    const res = await vercelHandler.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("restores the original Vercel path before routing", async () => {
    const request = new Request("https://example.com/") as Request & {
      path?: string;
    };
    Object.defineProperty(request, "path", { value: "/api/health" });
    const res = await vercelHandler.fetch(request);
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
