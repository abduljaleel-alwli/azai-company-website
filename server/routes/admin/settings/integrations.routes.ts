import { requireSudoMode } from "../../../middlewares/sudo.js";
import { Router } from "express";
import { updateIntegrations } from "../../../controllers/admin/settings/integrations.controller.js";
import { checkIdempotency } from "../../../middlewares/admin/idempotency.js";
import { validateRequest } from "../../../middlewares/validate.js";
import { integrationsSchema } from "../../../validations/admin/settings/index.js";

export const router = Router();
router.patch("/", requireSudoMode, checkIdempotency, validateRequest(integrationsSchema), updateIntegrations);
