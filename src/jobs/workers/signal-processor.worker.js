import { Worker } from "bullmq";
import { processScanSamples } from "../../processing/full-scan.orchestrator.js";

export function createSignalProcessorWorker(connection) {
  return new Worker("signal-processing", async job => processScanSamples(job.data.scanType, job.data.samples), { connection });
}
