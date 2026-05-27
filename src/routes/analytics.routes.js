import { Router } from "express";
import { analyticsOverview, computeWellness, generateInsights, trendSummary } from "../services/analytics.service.js";
import { ok } from "../utils/response.js";
import { requireAuth } from "../middleware/auth.js";

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

analyticsRouter.get("/", (req, res) => ok(req, res, analyticsOverview(req.user.id)));
analyticsRouter.get("/wellness", (req, res) => ok(req, res, { wellnessScore: computeWellness(req.user.id) }));
analyticsRouter.get("/insights", (req, res) => ok(req, res, generateInsights(req.user.id)));
analyticsRouter.get("/trends/:vital", (req, res) => ok(req, res, trendSummary(req.user.id, req.params.vital)));
