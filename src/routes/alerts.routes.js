import { Router } from "express";
import { dismissAlert, listAlerts, markAlertRead } from "../services/alert.service.js";
import { fail, ok } from "../utils/response.js";
import { requireAuth } from "../middleware/auth.js";

export const alertsRouter = Router();

alertsRouter.use(requireAuth);

alertsRouter.get("/", (req, res) => ok(req, res, listAlerts(req.user.id, { unreadOnly: req.query.unread === "true" })));

alertsRouter.patch("/:id/read", (req, res) => {
  const alert = markAlertRead(req.user.id, req.params.id);
  if (!alert) return fail(req, res, 404, "NOT_FOUND", "Alert not found");
  return ok(req, res, alert);
});

alertsRouter.patch("/:id/dismiss", (req, res) => {
  const alert = dismissAlert(req.user.id, req.params.id);
  if (!alert) return fail(req, res, 404, "NOT_FOUND", "Alert not found");
  return ok(req, res, alert);
});
