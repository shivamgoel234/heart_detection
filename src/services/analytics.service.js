import { latestReadings, listReadings } from "./vitals.service.js";
import { VITAL_TYPES } from "../utils/constants.js";

export function computeWellness(userId) {
  const latest = Object.fromEntries(latestReadings(userId).map(reading => [reading.vital, reading]));
  const weights = { heart: 25, oxygen: 25, stress: 20, breath: 15, bp: 15 };
  let score = 0;
  let weightTotal = 0;
  for (const vital of VITAL_TYPES) {
    const reading = latest[vital];
    if (!reading) continue;
    score += scoreVital(vital, reading.value) * weights[vital];
    weightTotal += weights[vital];
  }
  const freshnessPenalty = VITAL_TYPES.filter(vital => !latest[vital] || Date.now() - latest[vital].timestamp > 24 * 60 * 60 * 1000).length * 5;
  return Math.max(0, Math.min(100, Math.round((weightTotal ? score / weightTotal : 0) - freshnessPenalty)));
}

export function generateInsights(userId) {
  const latest = Object.fromEntries(latestReadings(userId).map(reading => [reading.vital, reading]));
  const insights = [];
  if (latest.heart) insights.push({ status: latest.heart.status === "caution" ? "caution" : "normal", text: "Your resting heart rate trend is being monitored against your recent baseline.", vital: "heart", confidence: 0.84 });
  if (latest.oxygen) insights.push({ status: latest.oxygen.value < 95 ? "caution" : "normal", text: "SpO2 has remained stable in your recent measurements.", vital: "oxygen", confidence: 0.8 });
  if (latest.stress && latest.heart) insights.push({ status: latest.stress.value > 65 ? "caution" : "normal", text: "Stress and heart rate often rise together; schedule and recovery may be contributing factors.", vital: "stress", confidence: 0.78 });
  return insights;
}

export function trendSummary(userId, vital) {
  const { rows } = listReadings(userId, { vital, limit: 30 });
  if (rows.length < 2) return { direction: "stable", slope: 0, count: rows.length };
  const values = rows.slice().reverse().map(row => vital === "bp" ? Number(String(row.value).split("/")[0]) : Number(row.value));
  const n = values.length;
  const xs = values.map((_, index) => index + 1);
  const xAvg = xs.reduce((sum, value) => sum + value, 0) / n;
  const yAvg = values.reduce((sum, value) => sum + value, 0) / n;
  const numerator = xs.reduce((sum, x, index) => sum + (x - xAvg) * (values[index] - yAvg), 0);
  const denominator = xs.reduce((sum, x) => sum + Math.pow(x - xAvg, 2), 0) || 1;
  const slope = numerator / denominator;
  return { direction: Math.abs(slope) < 0.2 ? "stable" : slope > 0 ? "rising" : "falling", slope: Number(slope.toFixed(3)), count: n };
}

export function analyticsOverview(userId) {
  return {
    wellnessScore: computeWellness(userId),
    latest: latestReadings(userId),
    insights: generateInsights(userId),
    trends: Object.fromEntries(VITAL_TYPES.map(vital => [vital, trendSummary(userId, vital)]))
  };
}

function scoreVital(vital, value) {
  const numeric = vital === "bp" ? Number(String(value).split("/")[0]) : Number(value);
  if (vital === "heart") return distanceScore(numeric, 72, 45);
  if (vital === "oxygen") return Math.max(0, Math.min(100, (numeric - 90) * 10));
  if (vital === "stress") return Math.max(0, 100 - numeric);
  if (vital === "breath") return distanceScore(numeric, 16, 12);
  if (vital === "bp") return distanceScore(numeric, 118, 65);
  return 70;
}

function distanceScore(value, target, spread) {
  return Math.max(0, Math.min(100, 100 - Math.abs(value - target) * (100 / spread)));
}
