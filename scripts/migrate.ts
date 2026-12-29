import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
if (!process.env.DATABASE_URL) { console.error("Set DATABASE_URL first."); process.exit(1); }
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
try {
  await db.query("SELECT pg_advisory_lock(7201)"); await db.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await db.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  for (const f of readdirSync("db/migrations").filter((x) => x.endsWith(".sql")).sort()) {
    if (done.has(f)) continue; await db.query("BEGIN");
    try { await db.query(readFileSync(`db/migrations/${f}`, "utf8")); await db.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]); await db.query("COMMIT"); console.log("applied", f); } catch (e) { await db.query("ROLLBACK"); throw e; }
  }
} finally { await db.end(); }
