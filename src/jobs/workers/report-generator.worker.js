import { Worker } from "bullmq";
import { generateReport } from "../../services/report.service.js";

export function createReportGeneratorWorker(connection) {
  return new Worker("report-generation", async job => generateReport(job.data.userId, job.data), { connection });
}
