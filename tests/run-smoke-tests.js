import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/server.js";
import { processHeartRate } from "../src/processing/heart-rate.processor.js";
import { computeWellness } from "../src/services/analytics.service.js";
import { createReading } from "../src/services/vitals.service.js";
import { memory } from "../src/services/store.js";

const app = createApp();

const waveform = Array.from({ length: 900 }, (_, index) => {
  const t = index / 30;
  return { timestamp: index * (1000 / 30), red: 130 + Math.sin(t * Math.PI * 2 * 1.2) * 10 };
});
const heart = processHeartRate(waveform, { sampleRate: 30 });
assert.equal(heart.vital, "heart");
assert.ok(heart.value >= 68 && heart.value <= 76, `expected heart rate near 72, got ${heart.value}`);

const score = computeWellness(memory.users[0].id);
assert.ok(score >= 0 && score <= 100, `wellness score out of bounds: ${score}`);

const alertResult = createReading(memory.users[0].id, { vital: "heart", value: 110, series: [100, 110] });
assert.equal(alertResult.alert.level, 2);

const login = await request(app).post("/api/v1/auth/login").send({ email: "alex@example.com", password: "vitalscan-demo" });
assert.equal(login.status, 200);
const token = login.body.data.accessToken;

const latest = await request(app).get("/api/v1/vitals/latest").set("Authorization", `Bearer ${token}`);
assert.equal(latest.status, 200);
assert.ok(latest.body.data.length > 0);

const scan = await request(app).post("/api/v1/scan").set("Authorization", `Bearer ${token}`).send({ scanType: "heart" });
assert.equal(scan.status, 201);

const complete = await request(app).post(`/api/v1/scan/${scan.body.data.id}/complete`).set("Authorization", `Bearer ${token}`).send();
assert.equal(complete.status, 200);
assert.equal(complete.body.data.readings[0].vital, "heart");

console.log("smoke-tests-ok");
