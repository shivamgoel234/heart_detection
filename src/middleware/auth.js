import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import { findUserById } from "../services/auth.service.js";
import { fail } from "../utils/response.js";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return fail(req, res, 401, "UNAUTHORIZED", "Missing bearer token");
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    const user = findUserById(payload.sub);
    if (!user) return fail(req, res, 401, "UNAUTHORIZED", "User no longer exists");
    req.user = user;
    next();
  } catch {
    return fail(req, res, 401, "UNAUTHORIZED", "Invalid or expired token");
  }
}

export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwt.secret);
      req.user = findUserById(payload.sub);
    } catch {
      req.user = null;
    }
  }
  next();
}
