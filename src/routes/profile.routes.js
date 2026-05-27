import { Router } from "express";
import { deleteAccount, exportUserData, getProfile, updateProfile } from "../services/user.service.js";
import { ok } from "../utils/response.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { profileSchema } from "../validators/profile.validators.js";

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get("/", (req, res) => ok(req, res, getProfile(req.user.id)));
profileRouter.patch("/", validate(profileSchema), (req, res) => ok(req, res, updateProfile(req.user.id, req.body)));
profileRouter.get("/export", (req, res) => ok(req, res, exportUserData(req.user.id)));
profileRouter.delete("/", (req, res) => ok(req, res, { deleted: deleteAccount(req.user.id) }));
