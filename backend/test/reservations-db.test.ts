import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const testUrl = process.env.TEST_DATABASE_URL;
const chargerA = "11111111-1111-4111-8111-111111111111";
const chargerB = "22222222-2222-4222-8222-222222222222";
const clientA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const clientB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type App = typeof import("../src/app").app;
type Db = ReturnType<typeof import("../src/db").getDb>;
type Rows = { rows: Record<string, string>[] };

describe.skipIf(!testUrl)("reservation writes against Postgres", () => {
  let app: App;
  let db: Db;

  function startsIn(minutes: number) {
    const date = new Date();
    date.setSeconds(0, 0);
    date.setMinutes(date.getMinutes() + minutes);
    return date;
  }

  async function rows(query: string) {
    const result = (await db.execute(sql.raw(query))) as Rows;
    return result.rows;
  }

  function post(
    chargerId: string,
    clientId: string,
    startsAt: Date,
    hours = 1,
  ) {
    return app.request("/api/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chargerId,
        clientId,
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + hours * 3_600_000).toISOString(),
      }),
    });
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = testUrl!;
    app = (await import("../src/app")).app;
    db = (await import("../src/db")).getDb();
    await db.execute(sql.raw("DROP TABLE IF EXISTS reservations, chargers CASCADE"));
    for (const file of [
      "0000_pale_lenny_balinger.sql",
      "0001_clammy_mojo.sql",
    ]) {
      const path = fileURLToPath(
        new URL(`../../database/migrations/${file}`, import.meta.url),
      );
      const statements = readFileSync(path, "utf8").split("--> statement-breakpoint");
      for (const statement of statements) {
        if (statement.trim()) await db.execute(sql.raw(statement));
      }
    }
    await db.execute(sql.raw(`
      INSERT INTO chargers (id, name, location, connector, power_kw, latitude, longitude)
      VALUES
        ('${chargerA}', 'Charger A', 'London', 'CCS', 22, 51.5007, -0.1246),
        ('${chargerB}', 'Charger B', 'Manchester', 'CCS', 50, 53.4808, -2.2426)
    `));
  });

  beforeEach(async () => {
    await db.execute(sql.raw("DELETE FROM reservations"));
  });

  afterAll(async () => {
    if (db) await db.$client.end();
  });

  it("stores a valid reservation", async () => {
    const response = await post(chargerA, clientA, startsIn(60));
    expect(response.status).toBe(201);
    const found = await rows("SELECT charger_id FROM reservations");
    expect(found).toHaveLength(1);
    expect(found[0]?.charger_id).toBe(chargerA);
  });

  it("rejects an overlap on the same charger", async () => {
    const start = startsIn(60);
    expect((await post(chargerA, clientA, start)).status).toBe(201);
    const response = await post(chargerA, clientB, startsIn(90));
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("CHARGER_BUSY");
    expect(await rows("SELECT id FROM reservations")).toHaveLength(1);
  });

  it("allows the same time on another charger", async () => {
    const start = startsIn(60);
    expect((await post(chargerA, clientA, start)).status).toBe(201);
    expect((await post(chargerB, clientA, start)).status).toBe(201);
    expect(await rows("SELECT id FROM reservations")).toHaveLength(2);
  });

  it("lets only the owner cancel", async () => {
    const created = await post(chargerA, clientA, startsIn(60));
    const { id } = (await created.json()) as { id: string };

    const wrong = await app.request(
      `/api/reservations/${id}?clientId=${clientB}`,
      { method: "DELETE" },
    );
    expect(wrong.status).toBe(404);
    expect(await rows("SELECT id FROM reservations")).toHaveLength(1);

    const right = await app.request(
      `/api/reservations/${id}?clientId=${clientA}`,
      { method: "DELETE" },
    );
    expect(right.status).toBe(204);
    expect(await rows("SELECT id FROM reservations")).toHaveLength(0);
  });
});
