// npm run db:setup  -> creates the tables and adds the sample shop. Safe to run again.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";
import { seed } from "./seed";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Put it in .env.local first (see .env.example).");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
    await seed(db);
    console.log("Database is ready.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
