import { sql } from "drizzle-orm";
import { createDb } from "./client.js";
import { chargers } from "./schema.js";

const db = createDb(process.env.DATABASE_URL ?? "");

await db
  .insert(chargers)
  .values([
    {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Charger A",
      location: "London — Westminster",
      connector: "CCS",
      powerKw: 22,
      latitude: 51.5007,
      longitude: -0.1246,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Charger B",
      location: "Manchester — City Centre",
      connector: "CCS",
      powerKw: 50,
      latitude: 53.4808,
      longitude: -2.2426,
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      name: "Charger C",
      location: "Bristol — Harbourside",
      connector: "Type 2",
      powerKw: 22,
      latitude: 51.4495,
      longitude: -2.5978,
    },
  ])
  .onConflictDoUpdate({
    target: chargers.id,
    set: {
      latitude: sql`excluded.latitude`,
      longitude: sql`excluded.longitude`,
    },
  });

await db.$client.end();
console.log("Seed: 3 chargers ready");
