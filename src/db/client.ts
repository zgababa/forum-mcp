import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "../config.js";
import * as schema from "./schema.js";

let pool: pg.Pool | undefined;

export function getPool() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: env.databaseUrl });
  }
  return pool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export type Db = ReturnType<typeof getDb>;

export const db = getDb();
