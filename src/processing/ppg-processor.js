export class PpgProcessor {
  constructor({ sampleRate = 30, smoothingWindow = 5 } = {}) {
    this.sampleRate = sampleRate;
    this.smoothingWindow = smoothingWindow;
  }

  movingAverage(values, windowSize = this.smoothingWindow) {
    return values.map((_, index) => {
      const start = Math.max(0, index - windowSize + 1);
      const slice = values.slice(start, index + 1);
      return slice.reduce((sum, value) => sum + value, 0) / slice.length;
    });
  }

  bandpassApprox(values) {
    if (values.length < 3) return values;
    const slow = this.movingAverage(values, Math.max(8, Math.round(this.sampleRate * 0.7)));
    const highPassed = values.map((value, index) => value - slow[index]);
    return this.movingAverage(highPassed, 3);
  }

  detectPeaks(values) {
    const peaks = [];
    if (values.length < 3) return peaks;
    const minDistance = Math.round(this.sampleRate * 0.32);
    const mean = average(values);
    const variance = average(values.map(value => Math.pow(value - mean, 2)));
    const threshold = mean + Math.sqrt(variance) * 0.55;
    for (let index = 1; index < values.length - 1; index += 1) {
      if (values[index] > threshold && values[index] > values[index - 1] && values[index] > values[index + 1]) {
        if (!peaks.length || index - peaks[peaks.length - 1] >= minDistance) peaks.push(index);
      }
    }
    return peaks;
  }

  rejectOutliers(intervals) {
    if (intervals.length < 3) return intervals;
    const sorted = [...intervals].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    return intervals.filter(value => Math.abs(value - median) < median * 0.22);
  }

  qualityScore(waveform, intervals) {
    if (waveform.length < this.sampleRate * 5 || intervals.length < 2) return 25;
    const meanInterval = average(intervals);
    const intervalVariance = average(intervals.map(value => Math.pow(value - meanInterval, 2)));
    const regularity = Math.max(0, 100 - Math.sqrt(intervalVariance) * 180);
    const amplitude = Math.max(...waveform) - Math.min(...waveform);
    const amplitudeScore = Math.max(0, Math.min(100, amplitude * 4));
    return Math.round(regularity * 0.7 + amplitudeScore * 0.3);
  }
}

export function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length;
}
