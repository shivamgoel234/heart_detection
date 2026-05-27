export function scheduleDailyInsights(queues) {
  if (!queues?.insights) return null;
  return queues.insights.upsertJobScheduler("daily-insights", { pattern: "0 7 * * *" }, { name: "daily-insights", data: {} });
}
