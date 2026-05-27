import { randomUUID } from "node:crypto";
import { memory } from "./store.js";
import { evaluateAlertForReading } from "./alert.service.js";
import { VITAL_META, VITAL_TYPES } from "../utils/constants.js";

export function classifyVital(vital, value) {
  if (vital === "bp") {
    const systolic = typeof value === "string" ? Number(value.split("/")[0]) : Number(value.systolic);
    if (systolic >= 140) return "elevated";
    if (systolic >= 130) return "caution";
    return "normal";
  }
  const numeric = Number(value);
  if (vital === "heart") return numeric > 100 ? "caution" : numeric < 50 ? "low" : "normal";
  if (vital === "oxygen") return numeric >= 98 ? "excellent" : numeric < 95 ? "caution" : "normal";
  if (vital === "stress") return numeric > 65 ? "caution" : numeric <= 40 ? "low" : "normal";
  if (vital === "breath") return numeric < 10 || numeric > 25 ? "caution" : "normal";
  return "normal";
}

export function latestReadings(userId) {
  return VITAL_TYPES.map(vital => getLatest(userId, vital)).filter(Boolean);
}

export function listReadings(userId, { vital, limit = 50, offset = 0 } = {}) {
  const rows = memory.readings
    .filter(reading => reading.userId === userId && (!vital || reading.vital === vital))
    .sort((a, b) => b.timestamp - a.timestamp);
  return { rows: rows.slice(offset, offset + limit), total: rows.length };
}

export function getLatest(userId, vital) {
  return memory.readings
    .filter(reading => reading.userId === userId && reading.vital === vital)
    .sort((a, b) => b.timestamp - a.timestamp)[0];
}

export function createReading(userId, input) {
  const vital = input.vital || input.vital_type;
  const value = normalizeValue(vital, input.value);
  const reading = {
    id: randomUUID(),
    clientId: input.id,
    userId,
    vital,
    value,
    status: input.status || classifyVital(vital, value),
    quality: input.quality || qualityFromScore(input.qualityScore),
    confidence: input.confidence || confidenceFromScore(input.qualityScore),
    qualityScore: input.qualityScore ?? 82,
    duration: input.duration || input.scan_duration || VITAL_META[vital].duration,
    timestamp: input.timestamp || Date.now(),
    series: input.series || [],
    scanMethod: input.scanMethod || "camera_ppg",
    deviceInfo: input.deviceInfo || {},
    algorithmVersion: input.algorithmVersion || "1.0.0",
    processingTimeMs: input.processingTimeMs
  };
  memory.readings.push(reading);
  const alert = evaluateAlertForReading(reading);
  return { reading, alert };
}

export function deleteReading(userId, id) {
  const index = memory.readings.findIndex(reading => reading.userId === userId && reading.id === id);
  if (index === -1) return false;
  memory.readings.splice(index, 1);
  return true;
}

function normalizeValue(vital, value) {
  if (vital === "bp") {
    if (typeof value === "string") return value;
    return `${value.systolic}/${value.diastolic}`;
  }
  return Number(value?.numeric ?? value);
}

function qualityFromScore(score = 82) {
  if (score >= 85) return "Excellent";
  if (score >= 65) return "Good";
  if (score >= 40) return "Fair";
  return "Poor";
}

function confidenceFromScore(score = 82) {
  if (score >= 80) return "High";
  if (score >= 55) return "Medium";
  return "Low";
}
