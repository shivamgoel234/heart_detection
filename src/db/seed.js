import bcrypt from "bcryptjs";
import { query, closePool } from "./pool.js";
import { DEMO_READINGS, VITAL_META } from "../utils/constants.js";

export async function seed() {
  const passwordHash = await bcrypt.hash("vitalscan-demo", 12);
  const user = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name, timezone)
     VALUES ($1, $2, 'Alex', 'Johnson', 'Asia/Calcutta')
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    ["alex@example.com", passwordHash]
  );
  const userId = user.rows[0].id;
  const now = Date.now();
  for (const [vital, value, status, hours, series] of DEMO_READINGS) {
    await query(
      `INSERT INTO vital_readings (user_id, vital_type, value, status, quality, confidence, quality_score, scan_duration, series_data, measured_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        userId,
        vital,
        JSON.stringify(vital === "bp" ? parseBloodPressure(value) : { numeric: value }),
        status,
        "Excellent",
        "High",
        88,
        VITAL_META[vital].duration,
        JSON.stringify(series),
        new Date(now + hours * 60 * 60 * 1000)
      ]
    );
  }
}

function parseBloodPressure(value) {
  const [systolic, diastolic] = String(value).split("/").map(Number);
  return { systolic, diastolic };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seed().finally(closePool);
}
