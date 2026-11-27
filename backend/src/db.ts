import { createDb } from "@spyrosoft/database";

let db: ReturnType<typeof createDb> | undefined;

export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  db ??= createDb(process.env.DATABASE_URL);
  return db;
}

export function dbCode(error: unknown): string | undefined {
  const value = error as { code?: string; cause?: { code?: string } } | null;
  return value?.code ?? value?.cause?.code;
}
