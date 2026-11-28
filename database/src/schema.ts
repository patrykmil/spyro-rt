import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const chargers = pgTable("chargers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  connector: text("connector").notNull().default("CCS"),
  powerKw: integer("power_kw").notNull().default(22),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const reservations = pgTable(
  "reservations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chargerId: uuid("charger_id")
      .notNull()
      .references(() => chargers.id, { onDelete: "cascade" }),
    clientId: text("client_id").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "reservations_duration",
      sql`${table.endsAt} > ${table.startsAt} and ${table.endsAt} - ${table.startsAt} between interval '1 hour' and interval '6 hours'`,
    ),
    index("reservations_starts_at_idx").on(table.startsAt),
    index("reservations_client_idx").on(table.clientId),
  ],
);

export type Charger = typeof chargers.$inferSelect;
export type Reservation = typeof reservations.$inferSelect;
