import { fail } from "../utils/response.js";
import { logger } from "../utils/logger.js";

export function notFound(req, res) {
  return fail(req, res, 404, "NOT_FOUND", "Route not found");
}

export function errorHandler(error, req, res, _next) {
  logger.error("request failed", { error: error.message, stack: error.stack, requestId: req.requestId });
  return fail(req, res, error.status || 500, error.code || "INTERNAL_ERROR", error.message || "Internal server error");
}
