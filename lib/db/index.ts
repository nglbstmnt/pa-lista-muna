// Server-only: Neon Postgres over HTTP, through Drizzle ORM.
import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export const dbConfigured = () => !!process.env.DATABASE_URL;

let client: ReturnType<typeof neon> | null = null;
let instance: NeonHttpDatabase<typeof schema> | null = null;
let ready: Promise<void> | null = null;

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Walang DATABASE_URL. I-connect ang Neon database (tingnan ang README).");
  if (!client) client = neon(url);
  if (!instance) instance = drizzle({ client, schema });
  return { client, db: instance };
}

/** Returns the Drizzle client, creating the tables on first use. */
export async function getDb() {
  const { client: sql, db } = connect();
  if (!ready) {
    ready = (async () => {
      for (const stmt of schema.CREATE_SQL) await sql.query(stmt);
    })().catch((caughtError) => {
      ready = null;
      throw caughtError;
    });
  }
  await ready;
  return db;
}

export { schema };
