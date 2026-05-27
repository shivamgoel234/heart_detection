import IORedis from "ioredis";
import { Queue } from "bullmq";
import { config } from "../config/index.js";

export function createQueues() {
  if (!config.useRedis) return { enabled: false, queues: {} };
  const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
  return {
    enabled: true,
    connection,
    queues: {
      signal: new Queue("signal-processing", { connection }),
      insights: new Queue("insight-generation", { connection }),
      reports: new Queue("report-generation", { connection })
    }
  };
}
