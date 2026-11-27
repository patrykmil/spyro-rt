import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export function createDb(url: string) {
  // Jedno połączenie na instancję funkcji (Vercel) — pooled URL z Neona.
  const pool = new Pool({ connectionString: url, max: 1 });
  return drizzle(pool, { schema });
}
