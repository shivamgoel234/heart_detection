import { Worker } from "bullmq";
import { generateInsights } from "../../services/analytics.service.js";

export function createInsightGeneratorWorker(connection) {
  return new Worker("insight-generation", async job => generateInsights(job.data.userId), { connection });
}
