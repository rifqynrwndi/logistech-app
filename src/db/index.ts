import "server-only";

import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let database: PostgresJsDatabase<typeof schema> | null = null;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb(): PostgresJsDatabase<typeof schema> | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;

  if (!database) {
    // Serverless platforms create many short-lived instances; keep one
    // connection per instance and use Supabase's pooler.
    const max = process.env.VERCEL || process.env.NETLIFY ? 1 : 5;
    database = drizzle(
      postgres(url, {
        max,
        idle_timeout: 20,
        connect_timeout: 10,
        prepare: false,
        queue_timeout: 5,
        query_timeout: 10,
        cancel_timeout: 3,
        max_lifetime: 300,
      }),
      { schema },
    );
  }
  return database;
}
