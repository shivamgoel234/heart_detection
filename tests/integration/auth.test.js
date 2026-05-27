import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/server.js";

describe("auth api", () => {
  const app = createApp();

  it("logs in seeded demo user and accesses latest vitals", async () => {
    const login = await request(app).post("/api/v1/auth/login").send({ email: "alex@example.com", password: "vitalscan-demo" });
    expect(login.status).toBe(200);
    const token = login.body.data.accessToken;
    const latest = await request(app).get("/api/v1/vitals/latest").set("Authorization", `Bearer ${token}`);
    expect(latest.status).toBe(200);
    expect(latest.body.data.length).toBeGreaterThan(0);
  });
});
