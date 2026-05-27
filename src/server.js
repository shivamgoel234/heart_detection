import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { config } from "./config/index.js";
import { logger } from "./utils/logger.js";
import { attachRequestMeta } from "./utils/response.js";
import { apiRouter } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { generalLimiter } from "./middleware/rate-limiter.js";
import { createWsServer } from "./websocket/ws-server.js";
import { closePool, healthCheck } from "./db/pool.js";
import { createQueues } from "./jobs/queue.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true
  }));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(attachRequestMeta);
  app.use("/api/v1", generalLimiter, apiRouter);
  app.use(express.static(config.rootDir, { extensions: ["html"] }));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(config.rootDir, "index.html"));
  });
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export function startServer() {
  const app = createApp();
  const server = http.createServer(app);
  const wss = createWsServer(server);
  const queues = createQueues();

  server.listen(config.port, "127.0.0.1", async () => {
    const db = await healthCheck();
    logger.info(`VitalScan AI running at http://127.0.0.1:${config.port}`, {
      database: db.enabled ? "postgres" : "memory",
      redis: queues.enabled
    });
  });

  async function shutdown(signal) {
    logger.info("shutting down", { signal });
    wss.close();
    server.close(async () => {
      await closePool();
      if (queues.connection) await queues.connection.quit();
      process.exit(0);
    });
  }

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
  return { app, server, wss, queues };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  startServer();
}
