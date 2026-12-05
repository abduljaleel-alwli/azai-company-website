import { Router } from "express";
import { getAdminTaxSettings, updateAdminTaxSettings } from "../../../controllers/admin/settings/tax.controller.js";
import { requireSudoMode } from "../../../middlewares/sudo.js";

export const taxRouter = Router();

taxRouter.get("/", getAdminTaxSettings);
taxRouter.post("/", requireSudoMode, updateAdminTaxSettings);
