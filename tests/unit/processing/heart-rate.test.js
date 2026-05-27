import { describe, expect, it } from "vitest";
import { processHeartRate } from "../../../src/processing/heart-rate.processor.js";

describe("processHeartRate", () => {
  it("extracts plausible BPM from a clean synthetic PPG waveform", () => {
    const samples = Array.from({ length: 900 }, (_, index) => {
      const t = index / 30;
      return { timestamp: index * (1000 / 30), red: 130 + Math.sin(t * Math.PI * 2 * 1.2) * 10 };
    });
    const result = processHeartRate(samples, { sampleRate: 30 });
    expect(result.value).toBeGreaterThanOrEqual(68);
    expect(result.value).toBeLessThanOrEqual(76);
    expect(result.vital).toBe("heart");
  });
});
