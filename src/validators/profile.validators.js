import { z } from "zod";

export const profileSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  dateOfBirth: z.string().optional(),
  sex: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
  heightCm: z.number().positive().optional(),
  weightKg: z.number().positive().optional(),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]).optional(),
  knownConditions: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  familyHistory: z.record(z.any()).optional(),
  units: z.enum(["metric", "imperial"]).optional(),
  notificationPrefs: z.record(z.any()).optional(),
  reminderSchedule: z.record(z.any()).optional(),
  healthGoals: z.record(z.any()).optional(),
  avatarUrl: z.string().url().optional(),
  timezone: z.string().optional()
});
