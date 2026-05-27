import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const envBoolean = z.preprocess((val) => {
  if (typeof val === "string") {
    if (val.toLowerCase() === "true" || val === "1") return true;
    if (val.toLowerCase() === "false" || val === "0") return false;
  }
  return val;
}, z.coerce.boolean());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4173),
  DATABASE_URL: z.string().default("postgresql://vitalscan:password@localhost:5432/vitalscan"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  JWT_SECRET: z.string().min(16).default("development-access-secret-change-before-production"),
  JWT_REFRESH_SECRET: z.string().min(16).default("development-refresh-secret-change-before-production"),
  JWT_EXPIRY: z.string().default("15m"),
  JWT_REFRESH_EXPIRY: z.string().default("7d"),
  CORS_ORIGINS: z.string().default("http://localhost:4173,http://127.0.0.1:4173"),
  ENCRYPTION_KEY: z.string().default("00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff"),
  FILE_STORAGE_PATH: z.string().default("./storage"),
  LOG_LEVEL: z.string().default("info"),
  USE_DATABASE: envBoolean.default(false),
  USE_REDIS: envBoolean.default(false)
});

const env = schema.parse(process.env);

export const config = {
  env: env.NODE_ENV,
  isProd: env.NODE_ENV === "production",
  isTest: env.NODE_ENV === "test",
  port: env.PORT,
  rootDir,
  databaseUrl: env.DATABASE_URL,
  redisUrl: env.REDIS_URL,
  jwt: {
    secret: env.JWT_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    expiry: env.JWT_EXPIRY,
    refreshExpiry: env.JWT_REFRESH_EXPIRY
  },
  corsOrigins: env.CORS_ORIGINS.split(",").map(origin => origin.trim()).filter(Boolean),
  encryptionKey: env.ENCRYPTION_KEY,
  storagePath: path.resolve(rootDir, env.FILE_STORAGE_PATH),
  logLevel: env.LOG_LEVEL,
  useDatabase: env.USE_DATABASE,
  useRedis: env.USE_REDIS
};
