import { processHeartRate } from "./heart-rate.processor.js";
import { processSpo2 } from "./spo2.processor.js";
import { processStress } from "./stress.processor.js";
import { processBreathingRate } from "./breathing-rate.processor.js";
import { processBloodPressure } from "./blood-pressure.processor.js";

export function processScanSamples(scanType, samples, options = {}) {
  const heart = processHeartRate(samples, options);
  if (scanType === "heart") return [heart];
  if (scanType === "oxygen") return [processSpo2(samples, options)];
  if (scanType === "stress") return [processStress(heart, options.profile)];
  if (scanType === "breath") return [processBreathingRate(samples, options)];
  if (scanType === "bp") return [processBloodPressure(heart, options.profile)];
  return [
    heart,
    processSpo2(samples, options),
    processStress(heart, options.profile),
    processBreathingRate(samples, options),
    processBloodPressure(heart, options.profile)
  ];
}
