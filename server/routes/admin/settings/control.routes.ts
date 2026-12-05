import { Router } from "express";
import { updateControl } from "../../../controllers/admin/settings/control.controller.js";
import { checkIdempotency } from "../../../middlewares/admin/idempotency.js";
import { validateRequest } from "../../../middlewares/validate.js";
import { controlSchema } from "../../../validations/admin/settings/index.js";
import { requireSudoMode } from "../../../middlewares/sudo.js";

export const router = Router();
router.patch("/", requireSudoMode, checkIdempotency, validateRequest(controlSchema), updateControl);
