import { Router } from "express";
import { getSettingsState } from "../../../controllers/admin/settings/general.controller.js";

export const router = Router();
router.get("/", getSettingsState);
