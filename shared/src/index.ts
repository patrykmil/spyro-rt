import { z } from "zod";

export const CLEAN_FUELS = [
  "biomass",
  "hydro",
  "nuclear",
  "solar",
  "wind",
] as const;

export const hoursSchema = z.coerce.number().int().min(1).max(6);

export const dateSchema = z.iso.datetime({ offset: true });

export const dateRangeSchema = z.object({
  from: dateSchema,
  to: dateSchema,
});
