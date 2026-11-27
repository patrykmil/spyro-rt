import { createDb } from "./client";
import { chargers } from "./schema";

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
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Charger B",
      location: "Manchester — City Centre",
      connector: "CCS",
      powerKw: 50,
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      name: "Charger C",
      location: "Bristol — Harbourside",
      connector: "Type 2",
      powerKw: 22,
    },
  ])
  .onConflictDoNothing({ target: chargers.id });

await db.$client.end();
console.log("Seed: 3 chargers ready");
