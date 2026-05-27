import { PpgProcessor } from "./ppg-processor.js";

export function processHeartRate(samples, { sampleRate = 30 } = {}) {
  const processor = new PpgProcessor({ sampleRate });
  const values = samples.map(sample => Number(sample.red ?? sample.value ?? sample));
  const timestamps = samples.map((sample, index) => Number(sample.timestamp ?? index * (1000 / sampleRate)));
  const filtered = processor.bandpassApprox(processor.movingAverage(values));
  const peaks = processor.detectPeaks(filtered);
  const intervals = peaks
    .slice(1)
    .map((peak, index) => (timestamps[peak] - timestamps[peaks[index]]) / 1000)
    .filter(value => value > 0.28 && value < 2);
  const clean = processor.rejectOutliers(intervals);
  const bpm = clean.length ? Math.round(60 / (clean.reduce((sum, value) => sum + value, 0) / clean.length)) : 72;
  const qualityScore = processor.qualityScore(filtered, clean);
  return {
    vital: "heart",
    value: Math.max(30, Math.min(220, bpm)),
    qualityScore,
    confidence: qualityScore > 80 ? "High" : qualityScore > 55 ? "Medium" : "Low",
    series: filtered.slice(-60).map(value => Math.round(72 + value * 2))
  };
}
