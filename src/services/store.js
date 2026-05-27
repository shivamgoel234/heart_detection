import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { DEMO_READINGS, VITAL_META } from "../utils/constants.js";

const now = Date.now();
const demoUserId = randomUUID();
const passwordHash = await bcrypt.hash("vitalscan-demo", 10);

export const memory = {
  users: [{
    id: demoUserId,
    email: "alex@example.com",
    passwordHash,
    firstName: "Alex",
    lastName: "Johnson",
    timezone: "Asia/Calcutta",
    units: "metric",
    notificationPrefs: { push: true, email: false, sms: false },
    healthGoals: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }],
  refreshTokens: [],
  readings: DEMO_READINGS.map(([vital, value, status, hours, series], index) => ({
    id: randomUUID(),
    clientId: `${vital}-${index}-${now}`,
    userId: demoUserId,
    vital,
    value,
    status,
    quality: index < 5 ? "Excellent" : "Good",
    confidence: index < 5 ? "High" : "Medium",
    qualityScore: index < 5 ? 90 : 75,
    duration: VITAL_META[vital].duration,
    timestamp: now + hours * 60 * 60 * 1000,
    series,
    scanMethod: "demo_seed",
    algorithmVersion: "1.0.0"
  })),
  scanSessions: [],
  alerts: [],
  reports: [],
  insights: [],
  audit: []
};

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}
