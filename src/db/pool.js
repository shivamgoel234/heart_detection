import pg from "pg";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

const { Pool } = pg;

export const pool = config.useDatabase
  ? new Pool({
      connectionString: config.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    })
  : null;

export async function query(text, params = []) {
  if (!pool) throw new Error("Database is disabled. Set USE_DATABASE=true to use PostgreSQL.");
  const started = Date.now();
  try {
    const result = await pool.query(text, params);
    logger.debug("db query", { durationMs: Date.now() - started, rows: result.rowCount });
    return result;
  } catch (error) {
    logger.error("db query failed", { error: error.message, text });
    throw error;
  }
}

export async function healthCheck() {
  if (!pool) return { enabled: false, ok: true };
  const result = await query("select 1 as ok");
  return { enabled: true, ok: result.rows[0]?.ok === 1 };
}

export async function closePool() {
  if (pool) await pool.end();
}
