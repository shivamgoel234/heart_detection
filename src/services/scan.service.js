import { randomUUID } from "node:crypto";
import { memory } from "./store.js";
import { createReading } from "./vitals.service.js";
import { processScanSamples } from "../processing/full-scan.orchestrator.js";

export function createScanSession(userId, scanType = "heart") {
  const session = {
    id: randomUUID(),
    userId,
    scanType,
    status: "initiated",
    progress: 0,
    currentPhase: "Ready",
    frameCount: 0,
    signalSamples: [],
    readingIds: [],
    createdAt: new Date().toISOString()
  };
  memory.scanSessions.push(session);
  return session;
}

export function updateScanSession(userId, id, patch) {
  const session = memory.scanSessions.find(row => row.userId === userId && row.id === id);
  if (!session) return null;
  Object.assign(session, patch);
  return session;
}

export function ingestScanSamples(userId, id, samples) {
  const session = memory.scanSessions.find(row => row.userId === userId && row.id === id);
  if (!session) return null;
  session.signalSamples.push(...samples);
  session.frameCount = session.signalSamples.length;
  session.status = "active";
  session.progress = Math.min(95, Math.round(session.frameCount / 9));
  session.currentPhase = "Analyzing signal";
  return session;
}

export function completeScanSession(userId, id) {
  const session = memory.scanSessions.find(row => row.userId === userId && row.id === id);
  if (!session) return null;
  const started = Date.now();
  const samples = session.signalSamples.length ? session.signalSamples : syntheticSamples();
  const results = processScanSamples(session.scanType, samples);
  const created = results.map(result => createReading(userId, {
    ...result,
    duration: Math.round(samples.length / 30),
    processingTimeMs: Date.now() - started,
    scanMethod: session.signalSamples.length ? "camera_ppg" : "simulated_camera_ppg"
  }));
  session.status = "completed";
  session.progress = 100;
  session.currentPhase = "Completed";
  session.completedAt = new Date().toISOString();
  session.readingIds = created.map(item => item.reading.id);
  return { session, readings: created.map(item => item.reading), alerts: created.map(item => item.alert).filter(Boolean) };
}

export function listScanSessions(userId) {
  return memory.scanSessions.filter(row => row.userId === userId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function syntheticSamples() {
  const samples = [];
  for (let index = 0; index < 900; index += 1) {
    const t = index / 30;
    samples.push({
      timestamp: index * (1000 / 30),
      red: 130 + Math.sin(t * Math.PI * 2 * 1.2) * 9 + Math.sin(t * 0.7) * 2,
      green: 118 + Math.sin(t * Math.PI * 2 * 1.2 + 0.4) * 5,
      luma: 80 + Math.sin(t * Math.PI * 2 * 0.26) * 6
    });
  }
  return samples;
}
