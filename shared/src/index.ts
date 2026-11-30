import { z } from "zod";

export const CLEAN_FUELS = [
  "biomass",
  "hydro",
  "nuclear",
  "solar",
  "wind",
] as const;

export const BOOKING_HORIZON_DAYS = 7;

export const hoursSchema = z.coerce.number().int().min(1).max(6);

export const dateSchema = z.iso.datetime({ offset: true });

export const dateRangeSchema = z.object({
  from: dateSchema,
  to: dateSchema,
});

export const chargerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  location: z.string(),
  connector: z.string(),
  powerKw: z.number().int(),
  latitude: z.number(),
  longitude: z.number(),
  createdAt: dateSchema,
});

export const reservationInputSchema = z
  .object({
    chargerId: z.uuid(),
    clientId: z.uuid(),
    startsAt: dateSchema,
    endsAt: dateSchema,
  })
  .refine((value) => {
    const duration = Date.parse(value.endsAt) - Date.parse(value.startsAt);
    return duration >= 3_600_000 && duration <= 21_600_000;
  }, { message: "Reservation must last between 1 and 6 hours" });

export const reservationSchema = z.object({
  id: z.uuid(),
  chargerId: z.uuid(),
  clientId: z.uuid(),
  startsAt: dateSchema,
  endsAt: dateSchema,
  createdAt: dateSchema,
});

export const dayMixSchema = z.object({
  date: z.string(),
  intervals: z.number().int(),
  expectedIntervals: z.number().int(),
  cleanShare: z.number(),
  mix: z.record(z.string(), z.number()),
});

export const energyMixSchema = z.object({ days: z.array(dayMixSchema) });

export const chargingWindowSchema = z.object({
  startsAt: dateSchema,
  endsAt: dateSchema,
  hours: hoursSchema,
  cleanShare: z.number(),
  slots: z.number().int(),
});

export const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type Charger = z.infer<typeof chargerSchema>;
export type ReservationInput = z.infer<typeof reservationInputSchema>;
export type Reservation = z.infer<typeof reservationSchema>;
export type DayMix = z.infer<typeof dayMixSchema>;
export type ChargingWindow = z.infer<typeof chargingWindowSchema>;
