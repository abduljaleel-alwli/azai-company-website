import { requireSudoMode } from "../../../middlewares/sudo.js";
import { Router } from "express";
import { updateBasicInfo } from "../../../controllers/admin/settings/basic-info.controller.js";
import { checkIdempotency } from "../../../middlewares/admin/idempotency.js";
import { validateRequest } from "../../../middlewares/validate.js";
import { basicInfoSchema } from "../../../validations/admin/settings/index.js";

export const router = Router();
router.patch("/", requireSudoMode, checkIdempotency, validateRequest(basicInfoSchema), updateBasicInfo);
