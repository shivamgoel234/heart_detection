import { nanoid } from "nanoid";

export function attachRequestMeta(req, _res, next) {
  req.requestId = req.headers["x-request-id"] || `req_${nanoid(12)}`;
  next();
}

export function ok(req, res, data, meta = {}) {
  return res.json({
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
      ...meta
    }
  });
}

export function created(req, res, data, meta = {}) {
  return res.status(201).json({
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
      ...meta
    }
  });
}

export function fail(req, res, status, code, message, details = undefined) {
  return res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.requestId
    }
  });
}
