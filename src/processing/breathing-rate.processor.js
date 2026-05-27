export function processBreathingRate(samples, { sampleRate = 30 } = {}) {
  const values = samples.map(sample => Number(sample.luma ?? sample.green ?? sample.value ?? 0));
  const durationMinutes = Math.max(0.25, values.length / sampleRate / 60);
  const crossings = [];
  const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  for (let index = 1; index < values.length; index += 1) {
    if (values[index - 1] < mean && values[index] >= mean) crossings.push(index);
  }
  const breath = Math.round(Math.max(8, Math.min(30, crossings.length / durationMinutes / 2 || 16)));
  return {
    vital: "breath",
    value: breath,
    qualityScore: values.length > sampleRate * 10 ? 78 : 55,
    confidence: values.length > sampleRate * 10 ? "Medium" : "Low",
    series: [breath - 1, breath, breath + 1, breath, breath]
  };
}
