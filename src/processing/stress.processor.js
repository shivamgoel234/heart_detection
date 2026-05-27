export function processStress(heartResult) {
  const heart = Number(heartResult?.value || 72);
  const variability = Math.max(8, Math.min(45, 95 - heart));
  const stress = Math.round(Math.max(5, Math.min(100, 70 - variability + Math.max(0, heart - 85) * 0.5)));
  return {
    vital: "stress",
    value: stress,
    qualityScore: heartResult?.qualityScore || 72,
    confidence: heartResult?.confidence || "Medium",
    series: [stress + 5, stress - 2, stress + 3, stress, Math.max(0, stress - 4)]
  };
}
