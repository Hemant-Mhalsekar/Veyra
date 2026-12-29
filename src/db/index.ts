import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import type { Db } from "./types";

const cache = globalThis as unknown as { veyraDb?: Promise<Db> };

/** True when a real database is connected. Without one the shop still runs, on in-memory sample data. */
export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

async function connect(): Promise<Db> {
  if (!process.env.DATABASE_URL) return (await import("./local")).createLocalDb();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 });
  // Neon closes idle connections when it goes to sleep. Without a listener that would crash the server.
  pool.on("error", (error) => console.error("Database connection closed:", error.message));
  return drizzle(pool, { schema });
}

export function getDb(): Promise<Db> {
  cache.veyraDb ??= connect().catch((error) => {
    cache.veyraDb = undefined;
    throw error;
  });
  return cache.veyraDb;
}
