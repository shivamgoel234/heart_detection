import { Router } from "express";
import { completeScanSession, createScanSession, ingestScanSamples, listScanSessions, updateScanSession } from "../services/scan.service.js";
import { created, fail, ok } from "../utils/response.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { createScanSchema, samplesSchema } from "../validators/scan.validators.js";
import { scanLimiter } from "../middleware/rate-limiter.js";

export const scanRouter = Router();

scanRouter.use(requireAuth, scanLimiter);

scanRouter.get("/", (req, res) => ok(req, res, listScanSessions(req.user.id)));

scanRouter.post("/", validate(createScanSchema), (req, res) => created(req, res, createScanSession(req.user.id, req.body.scanType)));

scanRouter.patch("/:id", (req, res) => {
  const session = updateScanSession(req.user.id, req.params.id, req.body);
  if (!session) return fail(req, res, 404, "NOT_FOUND", "Scan session not found");
  return ok(req, res, session);
});

scanRouter.post("/:id/samples", validate(samplesSchema), (req, res) => {
  const session = ingestScanSamples(req.user.id, req.params.id, req.body.samples);
  if (!session) return fail(req, res, 404, "NOT_FOUND", "Scan session not found");
  return ok(req, res, session);
});

scanRouter.post("/:id/complete", (req, res) => {
  const result = completeScanSession(req.user.id, req.params.id);
  if (!result) return fail(req, res, 404, "NOT_FOUND", "Scan session not found");
  return ok(req, res, result);
});
