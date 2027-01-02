// npm run db:sample            -> adds 10 sample customers with orders, for looking at the dashboard.
// npm run db:sample -- remove  -> takes them out again. Real orders are never touched.
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { addSamples, removeSamples } from "./sample";
import * as schema from "./schema";
import { databaseUrl } from "./url";

async function main() {
  const connectionString = databaseUrl();
  if (!connectionString) throw new Error("DATABASE_URL is missing. Put it in .env.local first (see .env.example).");
  const pool = new Pool({ connectionString }), db = drizzle(pool, { schema });
  try {
    console.log(process.argv[2] === "remove" ? `Removed ${await removeSamples(db)} sample orders and the sample customers.` : `Added ${await addSamples(db)} sample orders.`);
  } finally { await pool.end(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
