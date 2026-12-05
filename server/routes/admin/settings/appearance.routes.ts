import { requireSudoMode } from "../../../middlewares/sudo.js";
import { Router } from "express";
import { updateAppearance } from "../../../controllers/admin/settings/appearance.controller.js";
import { checkIdempotency } from "../../../middlewares/admin/idempotency.js";
import multer from "multer";

const storage = multer.memoryStorage();
const maxUploadSize = process.env.MAX_UPLOAD_SIZE_MB ? parseInt(process.env.MAX_UPLOAD_SIZE_MB) * 1024 * 1024 : 5 * 1024 * 1024;
const upload = multer({ 
  storage,
  limits: { fileSize: maxUploadSize } 
});

export const router = Router();
router.patch("/", upload.fields([{ name: 'logoFile', maxCount: 1 }, { name: 'faviconFile', maxCount: 1 }]), requireSudoMode, checkIdempotency, updateAppearance);
