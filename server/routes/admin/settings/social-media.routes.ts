import { Router } from "express";
import { updateSocialMedia } from "../../../controllers/admin/settings/social-media.controller.js";
import { checkIdempotency } from "../../../middlewares/admin/idempotency.js";
import { validateRequest } from "../../../middlewares/validate.js";
import { socialMediaSchema } from "../../../validations/admin/settings/index.js";

export const router = Router();
router.patch("/", checkIdempotency, validateRequest(socialMediaSchema), updateSocialMedia);
