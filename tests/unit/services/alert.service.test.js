import { describe, expect, it } from "vitest";
import { createReading } from "../../../src/services/vitals.service.js";
import { memory } from "../../../src/services/store.js";

describe("alert service", () => {
  it("creates a warning alert for elevated heart rate", () => {
    const result = createReading(memory.users[0].id, { vital: "heart", value: 110, series: [100, 110] });
    expect(result.alert).toMatchObject({ level: 2, vitalType: "heart" });
  });
});
