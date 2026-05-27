export const VITAL_TYPES = ["heart", "oxygen", "stress", "breath", "bp"];

export const VITAL_META = {
  heart: { name: "Heart Rate", unit: "BPM", duration: 30, optimal: [60, 100] },
  oxygen: { name: "Blood Oxygen", unit: "%", duration: 45, optimal: [95, 100] },
  stress: { name: "Stress Level", unit: "/100", duration: 60, optimal: [0, 45] },
  breath: { name: "Breathing Rate", unit: "/min", duration: 30, optimal: [12, 20] },
  bp: { name: "Blood Pressure", unit: "mmHg", duration: 60, optimal: [90, 120] }
};

export const DEMO_READINGS = [
  ["heart", 72, "normal", -1, [68, 73, 75, 70, 72, 71, 72]],
  ["oxygen", 98, "excellent", -4, [97, 98, 98, 97, 99, 98, 98]],
  ["stress", 35, "low", -7, [42, 38, 51, 46, 33, 39, 35]],
  ["breath", 16, "normal", -9, [15, 16, 16, 14, 17, 15, 16]],
  ["bp", "120/80", "normal", -12, ["118/78", "122/80", "121/79", "119/78", "120/80", "117/77", "120/80"]],
  ["heart", 108, "caution", -26, [72, 77, 84, 91, 103, 108]],
  ["stress", 65, "caution", -30, [42, 48, 58, 65]],
  ["oxygen", 97, "normal", -34, [96, 97, 98, 97]]
];

export const MEDICAL_DISCLAIMER = "VitalScan AI provides wellness information only and is not a medical diagnosis. Seek professional care for symptoms or persistent unusual readings.";
