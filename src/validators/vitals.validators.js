import { z } from "zod";
import { VITAL_TYPES } from "../utils/constants.js";

export const vitalReadingSchema = z.object({
  vital: z.enum(VITAL_TYPES),
  value: z.union([z.number(), z.string(), z.object({ numeric: z.number().optional(), systolic: z.number().optional(), diastolic: z.number().optional() })]),
  status: z.string().optional(),
  quality: z.string().optional(),
  confidence: z.string().optional(),
  qualityScore: z.number().min(0).max(100).optional(),
  duration: z.number().positive().optional(),
  timestamp: z.number().optional(),
  series: z.array(z.union([z.number(), z.string()])).default([]),
  deviceInfo: z.record(z.any()).optional()
});

export const vitalQuerySchema = z.object({
  vital: z.enum(VITAL_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0)
});
