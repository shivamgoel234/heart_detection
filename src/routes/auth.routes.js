import { Router } from "express";
import { login, refresh, register, revoke } from "../services/auth.service.js";
import { ok, created } from "../utils/response.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, refreshSchema, registerSchema } from "../validators/auth.validators.js";
import { authLimiter } from "../middleware/rate-limiter.js";

export const authRouter = Router();

authRouter.post("/register", authLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    const data = await register(req.body, { userAgent: req.headers["user-agent"] });
    return created(req, res, data);
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/login", authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    return ok(req, res, await login(req.body, { userAgent: req.headers["user-agent"] }));
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/refresh", validate(refreshSchema), (req, res, next) => {
  try {
    return ok(req, res, refresh(req.body.refreshToken));
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/logout", validate(refreshSchema), (req, res) => {
  revoke(req.body.refreshToken);
  return ok(req, res, { loggedOut: true });
});
