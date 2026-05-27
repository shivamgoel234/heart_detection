export function processBloodPressure(heartResult, profile = {}) {
  const heart = Number(heartResult?.value || 72);
  const ageFactor = profile.dateOfBirth ? Math.max(0, new Date().getFullYear() - new Date(profile.dateOfBirth).getFullYear() - 35) * 0.12 : 0;
  const systolic = Math.round(112 + Math.max(0, heart - 70) * 0.35 + ageFactor);
  const diastolic = Math.round(74 + Math.max(0, heart - 70) * 0.16 + ageFactor * 0.4);
  return {
    vital: "bp",
    value: `${systolic}/${diastolic}`,
    qualityScore: heartResult?.qualityScore || 68,
    confidence: "Low",
    series: [`${systolic - 2}/${diastolic - 1}`, `${systolic}/${diastolic}`, `${systolic + 1}/${diastolic}`]
  };
}
