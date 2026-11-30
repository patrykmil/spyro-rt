import { swaggerUI } from "@hono/swagger-ui";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { chargers, reservations } from "@spyrosoft/database";
import {
  BOOKING_HORIZON_DAYS,
  chargingWindowSchema,
  chargerSchema,
  dateRangeSchema,
  energyMixSchema,
  errorSchema,
  hoursSchema,
  reservationInputSchema,
  reservationSchema,
} from "@spyrosoft/shared";
import { and, eq, gte, lte } from "drizzle-orm";
import { dbCode, getDb } from "./db.js";
import {
  fetchGeneration,
  findChargingWindow,
  londonDate,
  summarizeMix,
} from "./energy.js";

const json = <T extends z.ZodType>(schema: T, description: string) => ({
  description,
  content: { "application/json": { schema } },
});

const errors = {
  400: json(errorSchema, "Invalid request"),
  404: json(errorSchema, "Not found"),
  409: json(errorSchema, "Conflict"),
  422: json(errorSchema, "No complete window available"),
  502: json(errorSchema, "Upstream unavailable"),
};

export const app = new OpenAPIHono({
  defaultHook: (result, c) => {
    if ("error" in result) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request",
            details: result.error.issues,
          },
        },
        400,
      );
    }
  },
});

const health = createRoute({
  method: "get",
  path: "/api/health",
  responses: { 200: json(z.object({ ok: z.literal(true) }), "API is healthy") },
});
app.openapi(health, (c) => c.json({ ok: true }));

const listChargers = createRoute({
  method: "get",
  path: "/api/chargers",
  responses: { 200: json(z.array(chargerSchema), "List of chargers"), ...errors },
});
app.openapi(listChargers, async (c) => {
  const rows = await getDb().select().from(chargers).orderBy(chargers.id);
  return c.json(
    rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    200,
  );
});

const energyMix = createRoute({
  method: "get",
  path: "/api/energy/mix",
  request: {
    query: z.object({
      days: z.coerce.number().int().min(1).max(3).default(3),
    }),
  },
  responses: { 200: json(energyMixSchema, "Energy mix per day"), ...errors },
});
app.openapi(energyMix, async (c) => {
  const { days } = c.req.valid("query");
  const now = new Date();
  const dates = Array.from({ length: days }, (_, index) =>
    londonDate(new Date(now.getTime() + index * 86_400_000)),
  );
  try {
    const slots = await fetchGeneration(
      now,
      new Date(now.getTime() + days * 86_400_000),
    );
    return c.json({ days: summarizeMix(slots, dates) }, 200);
  } catch {
    return c.json(
      {
        error: {
          code: "UPSTREAM_UNAVAILABLE",
          message: "Failed to fetch Carbon Intensity API data",
        },
      },
      502,
    );
  }
});

const chargingWindow = createRoute({
  method: "get",
  path: "/api/energy/charging-window",
  request: { query: z.object({ hours: hoursSchema }) },
  responses: {
    200: json(chargingWindowSchema, "Cleanest charging window"),
    ...errors,
  },
});
app.openapi(chargingWindow, async (c) => {
  const { hours } = c.req.valid("query");
  const now = new Date();
  try {
    const slots = await fetchGeneration(
      now,
      new Date(now.getTime() + 48 * 3_600_000),
    );
    const window = findChargingWindow(slots, hours, now);
    if (!window) {
      return c.json(
        {
          error: {
            code: "NO_COMPLETE_WINDOW",
            message: "No complete window in the available data",
          },
        },
        422,
      );
    }
    return c.json(window, 200);
  } catch {
    return c.json(
      {
        error: {
          code: "UPSTREAM_UNAVAILABLE",
          message: "Failed to fetch Carbon Intensity API data",
        },
      },
      502,
    );
  }
});

const listReservations = createRoute({
  method: "get",
  path: "/api/reservations",
  request: {
    query: dateRangeSchema.extend({ clientId: z.uuid().optional() }),
  },
  responses: {
    200: json(z.array(reservationSchema), "Reservations in range"),
    ...errors,
  },
});
app.openapi(listReservations, async (c) => {
  const { from, to, clientId } = c.req.valid("query");
  if (Date.parse(to) <= Date.parse(from)) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "'to' must be after 'from'",
        },
      },
      400,
    );
  }
  const filters = [
    gte(reservations.startsAt, new Date(from)),
    lte(reservations.startsAt, new Date(to)),
  ];
  if (clientId) filters.push(eq(reservations.clientId, clientId));
  const rows = await getDb()
    .select()
    .from(reservations)
    .where(and(...filters))
    .orderBy(reservations.startsAt);
  return c.json(
    rows.map((row) => ({
      ...row,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    })),
    200,
  );
});

const createReservation = createRoute({
  method: "post",
  path: "/api/reservations",
  request: {
    body: {
      content: { "application/json": { schema: reservationInputSchema } },
    },
  },
  responses: { 201: json(reservationSchema, "Reservation created"), ...errors },
});
app.openapi(createReservation, async (c) => {
  const body = c.req.valid("json");
  if (Date.parse(body.startsAt) < Date.now() - 60_000) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Reservation cannot start in the past",
        },
      },
      400,
    );
  }
  if (
    Date.parse(body.startsAt) >
    Date.now() + BOOKING_HORIZON_DAYS * 86_400_000
  ) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: `Reservation cannot start more than ${BOOKING_HORIZON_DAYS} days ahead`,
        },
      },
      400,
    );
  }
  const db = getDb();
  const [charger] = await db
    .select({ id: chargers.id })
    .from(chargers)
    .where(eq(chargers.id, body.chargerId))
    .limit(1);
  if (!charger) {
    return c.json(
      { error: { code: "CHARGER_NOT_FOUND", message: "Charger not found" } },
      404,
    );
  }
  try {
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: body.chargerId,
        clientId: body.clientId,
        startsAt: new Date(body.startsAt),
        endsAt: new Date(body.endsAt),
      })
      .returning();
    if (!row) throw new Error("No row returned after insert");
    return c.json(
      {
        ...row,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
      },
      201,
    );
  } catch (error) {
    const code = dbCode(error);
    if (code === "23P01") {
      return c.json(
        { error: { code: "CHARGER_BUSY", message: "Charger is already booked for this period" } },
        409,
      );
    }
    if (code === "23514") {
      return c.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid reservation duration" } },
        400,
      );
    }
    throw error;
  }
});

const deleteReservation = createRoute({
  method: "delete",
  path: "/api/reservations/{id}",
  request: {
    params: z.object({ id: z.uuid() }),
    query: z.object({ clientId: z.uuid() }),
  },
  responses: { 204: { description: "Reservation cancelled" }, ...errors },
});
app.openapi(deleteReservation, async (c) => {
  const { id } = c.req.valid("param");
  const { clientId } = c.req.valid("query");
  const db = getDb();
  const [row] = await db
    .select()
    .from(reservations)
    .where(eq(reservations.id, id))
    .limit(1);
  if (!row || row.clientId !== clientId) {
    return c.json(
      { error: { code: "RESERVATION_NOT_FOUND", message: "Reservation not found" } },
      404,
    );
  }
  await db
    .delete(reservations)
    .where(and(eq(reservations.id, id), eq(reservations.clientId, clientId)));
  return c.body(null, 204);
});

app.doc("/api/openapi.json", {
  openapi: "3.1.0",
  info: {
    title: "Green Charging API",
    version: "0.0.1",
    description: "Energy mix, charging window and charger reservations.",
  },
});

app.get("/api/docs", swaggerUI({ url: "/api/openapi.json" }));
