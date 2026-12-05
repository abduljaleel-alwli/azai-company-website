import { Router } from "express";
import { getActivityLogs, getActivityLogById } from "../../../controllers/admin/activity/activity.controller.js";

export const router = Router();

router.get("/", getActivityLogs);
router.get("/:id", getActivityLogById);
