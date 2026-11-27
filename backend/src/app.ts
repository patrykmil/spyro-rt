import { swaggerUI } from "@hono/swagger-ui";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

export const app = new OpenAPIHono();

const health = createRoute({
  method: "get",
  path: "/api/health",
  responses: {
    200: {
      description: "API działa",
      content: {
        "application/json": {
          schema: z.object({ ok: z.literal(true) }),
        },
      },
    },
  },
});

app.openapi(health, (c) => c.json({ ok: true }));

app.doc("/api/openapi.json", {
  openapi: "3.1.0",
  info: {
    title: "Green Charging API",
    version: "0.0.1",
    description: "Miks energetyczny, okno ładowania i rezerwacje ładowarek.",
  },
});

app.get("/api/docs", swaggerUI({ url: "/api/openapi.json" }));
