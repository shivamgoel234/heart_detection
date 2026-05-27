import { Router } from "express";
import { generateReport, listReports } from "../services/report.service.js";
import { created, fail, ok } from "../utils/response.js";
import { requireAuth } from "../middleware/auth.js";

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get("/", (req, res) => ok(req, res, listReports(req.user.id)));

reportsRouter.post("/", async (req, res, next) => {
  try {
    return created(req, res, await generateReport(req.user.id, req.body));
  } catch (error) {
    return next(error);
  }
});

reportsRouter.get("/:id/download", (req, res) => {
  const report = listReports(req.user.id).find(item => item.id === req.params.id || item.reportIdCode === req.params.id);
  if (!report) return fail(req, res, 404, "NOT_FOUND", "Report not found");
  return res.download(report.pdfPath, `${report.reportIdCode}.pdf`);
});
