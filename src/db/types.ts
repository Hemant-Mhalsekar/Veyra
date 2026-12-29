import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Any Postgres driver: Neon in production, PGlite in tests and when no database is connected. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
