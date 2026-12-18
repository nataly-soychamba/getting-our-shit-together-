import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const needsSsl = !/localhost|127\.0\.0\.1/.test(connectionString);
  return new Pool({
    connectionString,
    max: 5,
    ssl: needsSsl ? { rejectUnauthorized: true } : undefined,
  });
}

let _db: NodePgDatabase<typeof schema> | undefined;

export function getDb() {
  if (!_db) {
    const pool = globalForDb.pool ?? createPool();
    if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;
    _db = drizzle(pool, { schema });
  }
  return _db;
}

export { schema };
