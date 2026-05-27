import { describe, expect, it } from "vitest";
import { computeWellness } from "../../../src/services/analytics.service.js";
import { memory } from "../../../src/services/store.js";

describe("analytics service", () => {
  it("computes a bounded wellness score for seeded demo data", () => {
    const score = computeWellness(memory.users[0].id);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});
