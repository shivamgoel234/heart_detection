import { memory, publicUser } from "./store.js";

export function getProfile(userId) {
  return publicUser(memory.users.find(user => user.id === userId));
}

export function updateProfile(userId, patch) {
  const user = memory.users.find(row => row.id === userId);
  if (!user) return null;
  const allowed = ["firstName", "lastName", "dateOfBirth", "sex", "heightCm", "weightKg", "activityLevel", "knownConditions", "medications", "familyHistory", "units", "notificationPrefs", "reminderSchedule", "healthGoals", "avatarUrl", "timezone"];
  for (const key of allowed) {
    if (patch[key] !== undefined) user[key] = patch[key];
  }
  user.updatedAt = new Date().toISOString();
  return publicUser(user);
}

export function exportUserData(userId) {
  return {
    profile: getProfile(userId),
    readings: memory.readings.filter(row => row.userId === userId),
    alerts: memory.alerts.filter(row => row.userId === userId),
    reports: memory.reports.filter(row => row.userId === userId)
  };
}

export function deleteAccount(userId) {
  memory.users = memory.users.filter(row => row.id !== userId);
  memory.readings = memory.readings.filter(row => row.userId !== userId);
  memory.alerts = memory.alerts.filter(row => row.userId !== userId);
  memory.reports = memory.reports.filter(row => row.userId !== userId);
  memory.scanSessions = memory.scanSessions.filter(row => row.userId !== userId);
  return true;
}
