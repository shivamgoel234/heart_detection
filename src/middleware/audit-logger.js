import { memory } from "../services/store.js";

export function audit(action, resource) {
  return (req, _res, next) => {
    memory.audit.push({
      userId: req.user?.id,
      action,
      resource,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
      details: { method: req.method, path: req.originalUrl },
      createdAt: new Date().toISOString()
    });
    next();
  };
}
