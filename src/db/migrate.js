import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, closePool } from "./pool.js";
import { logger } from "../utils/logger.js";

const dir = path.dirname(fileURLToPath(import.meta.url));

export async function migrate() {
  const sql = await fs.readFile(path.join(dir, "schema.sql"), "utf8");
  await query("CREATE TABLE IF NOT EXISTS _migrations (name text primary key, applied_at timestamptz not null default now())");
  const name = "0001_schema.sql";
  const existing = await query("SELECT name FROM _migrations WHERE name = $1", [name]);
  if (existing.rowCount) {
    logger.info("migration already applied", { name });
    return;
  }
  await query(sql);
  await query("INSERT INTO _migrations (name) VALUES ($1)", [name]);
  logger.info("migration applied", { name });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  migrate().finally(closePool);
}
