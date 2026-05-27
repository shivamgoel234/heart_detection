import { Router } from "express";
import { createReading, deleteReading, latestReadings, listReadings } from "../services/vitals.service.js";
import { created, ok, fail } from "../utils/response.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { vitalQuerySchema, vitalReadingSchema } from "../validators/vitals.validators.js";

export const vitalsRouter = Router();

vitalsRouter.use(requireAuth);

vitalsRouter.get("/", validate(vitalQuerySchema, "query"), (req, res) => {
  const result = listReadings(req.user.id, req.query);
  return ok(req, res, result.rows, { pagination: { total: result.total, limit: req.query.limit, offset: req.query.offset } });
});

vitalsRouter.get("/latest", (req, res) => ok(req, res, latestReadings(req.user.id)));

vitalsRouter.post("/", validate(vitalReadingSchema), (req, res) => {
  const result = createReading(req.user.id, req.body);
  return created(req, res, result);
});

vitalsRouter.delete("/:id", (req, res) => {
  if (!deleteReading(req.user.id, req.params.id)) return fail(req, res, 404, "NOT_FOUND", "Reading not found");
  return ok(req, res, { deleted: true });
});
