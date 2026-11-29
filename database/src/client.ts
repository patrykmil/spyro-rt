import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

export function createDb(url: string) {
  // One connection per function instance (Vercel) using Neon's pooled URL.
  const pool = new Pool({ connectionString: url, max: 1 });
  return drizzle(pool, { schema });
}
