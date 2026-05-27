import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { vitalsRouter } from "./vitals.routes.js";
import { scanRouter } from "./scan.routes.js";
import { analyticsRouter } from "./analytics.routes.js";
import { alertsRouter } from "./alerts.routes.js";
import { profileRouter } from "./profile.routes.js";
import { reportsRouter } from "./reports.routes.js";
import { ok } from "../utils/response.js";
import { MEDICAL_DISCLAIMER } from "../utils/constants.js";

export const apiRouter = Router();

apiRouter.get("/health", (req, res) => ok(req, res, { status: "ok", disclaimer: MEDICAL_DISCLAIMER }));
apiRouter.use("/auth", authRouter);
apiRouter.use("/vitals", vitalsRouter);
apiRouter.use("/scan", scanRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/alerts", alertsRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/reports", reportsRouter);
