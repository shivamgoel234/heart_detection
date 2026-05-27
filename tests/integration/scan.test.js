import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/server.js";

describe("scan api", () => {
  const app = createApp();

  it("creates and completes a simulated scan", async () => {
    const login = await request(app).post("/api/v1/auth/login").send({ email: "alex@example.com", password: "vitalscan-demo" });
    const token = login.body.data.accessToken;
    const created = await request(app).post("/api/v1/scan").set("Authorization", `Bearer ${token}`).send({ scanType: "heart" });
    expect(created.status).toBe(201);
    const completed = await request(app).post(`/api/v1/scan/${created.body.data.id}/complete`).set("Authorization", `Bearer ${token}`).send();
    expect(completed.status).toBe(200);
    expect(completed.body.data.readings[0].vital).toBe("heart");
  });
});
