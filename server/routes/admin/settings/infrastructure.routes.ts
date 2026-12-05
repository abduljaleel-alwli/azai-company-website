import { Router } from "express";
import { updateInfrastructure, getInfrastructure } from "../../../controllers/admin/settings/infrastructure.controller.js";
import { checkIdempotency } from "../../../middlewares/admin/idempotency.js";
import { validateRequest } from "../../../middlewares/validate.js";
import { infrastructureSchema } from "../../../validations/admin/settings/index.js";
import { requireSudoMode } from "../../../middlewares/sudo.js";

export const router = Router();

router.get("/", getInfrastructure);
router.patch("/", requireSudoMode, checkIdempotency, validateRequest(infrastructureSchema), updateInfrastructure);
