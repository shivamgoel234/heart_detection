import { z } from "zod";

export const createScanSchema = z.object({
  scanType: z.enum(["heart", "oxygen", "stress", "breath", "bp", "full"]).default("heart")
});

export const samplesSchema = z.object({
  samples: z.array(z.object({
    timestamp: z.number().optional(),
    red: z.number().optional(),
    green: z.number().optional(),
    blue: z.number().optional(),
    luma: z.number().optional(),
    value: z.number().optional()
  })).min(1).max(5000)
});
