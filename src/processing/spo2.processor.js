import { average } from "./ppg-processor.js";

export function processSpo2(samples) {
  const reds = samples.map(sample => Number(sample.red ?? sample.value ?? 130));
  const greens = samples.map(sample => Number(sample.green ?? sample.red ?? sample.value ?? 120));
  const redAc = Math.max(...reds) - Math.min(...reds);
  const greenAc = Math.max(...greens) - Math.min(...greens);
  const ratio = (redAc / Math.max(1, average(reds))) / Math.max(0.01, greenAc / Math.max(1, average(greens)));
  const spo2 = Math.round(Math.max(88, Math.min(100, 104 - 5 * ratio)));
  return {
    vital: "oxygen",
    value: spo2,
    qualityScore: spo2 >= 95 ? 86 : 64,
    confidence: samples.length > 100 ? "Medium" : "Low",
    series: [spo2 - 1, spo2, spo2, Math.min(100, spo2 + 1), spo2]
  };
}
