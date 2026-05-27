import { randomUUID } from "node:crypto";
import { memory } from "./store.js";

const ALERT_RULES = [
  { vital: "heart", condition: v => v > 100 && v <= 150, level: 2, title: "Elevated Heart Rate" },
  { vital: "heart", condition: v => v > 150, level: 3, title: "Very High Heart Rate" },
  { vital: "heart", condition: v => v < 50, level: 2, title: "Low Heart Rate" },
  { vital: "oxygen", condition: v => v < 95 && v >= 90, level: 2, title: "Low Blood Oxygen" },
  { vital: "oxygen", condition: v => v < 90, level: 3, title: "Critically Low Oxygen" },
  { vital: "stress", condition: v => v > 75, level: 2, title: "High Stress Detected" },
  { vital: "bp", condition: v => v >= 140 && v < 180, level: 2, title: "Elevated Blood Pressure" },
  { vital: "bp", condition: v => v >= 180, level: 3, title: "Very High Blood Pressure" },
  { vital: "breath", condition: v => v > 25, level: 2, title: "Rapid Breathing Detected" },
  { vital: "breath", condition: v => v < 10, level: 2, title: "Slow Breathing Detected" }
];

export function evaluateAlertForReading(reading) {
  const comparable = reading.vital === "bp" ? Number(String(reading.value).split("/")[0]) : Number(reading.value);
  const rule = ALERT_RULES.find(item => item.vital === reading.vital && item.condition(comparable));
  if (!rule) return null;
  const alert = {
    id: randomUUID(),
    userId: reading.userId,
    readingId: reading.id,
    level: rule.level,
    vitalType: reading.vital,
    title: rule.title,
    message: `${rule.title} was detected from your latest ${reading.vital} reading.`,
    recommendations: ["Rest for 5 minutes", "Hydrate", "Re-measure", "Contact a clinician if symptoms persist"],
    isRead: false,
    createdAt: new Date().toISOString()
  };
  memory.alerts.push(alert);
  return alert;
}

export function listAlerts(userId, { unreadOnly = false } = {}) {
  return memory.alerts
    .filter(alert => alert.userId === userId && (!unreadOnly || !alert.isRead))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function markAlertRead(userId, id) {
  const alert = memory.alerts.find(row => row.userId === userId && row.id === id);
  if (!alert) return null;
  alert.isRead = true;
  return alert;
}

export function dismissAlert(userId, id) {
  const alert = memory.alerts.find(row => row.userId === userId && row.id === id);
  if (!alert) return null;
  alert.dismissedAt = new Date().toISOString();
  alert.isRead = true;
  return alert;
}
