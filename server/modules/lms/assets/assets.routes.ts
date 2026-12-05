import { Router } from "express";
import { AssetsController, multerUpload } from "./assets.controller.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";

export const assetsSubRouter = Router();

assetsSubRouter.get("/", requirePermission("lms:assets:manage", "LMS"), AssetsController.getMediaAssets);
assetsSubRouter.get("/stats", requirePermission("lms:assets:manage", "LMS"), AssetsController.getStats);
assetsSubRouter.get("/:id/references", requirePermission("lms:assets:manage", "LMS"), AssetsController.getAssetReferences);
assetsSubRouter.post("/upload", requirePermission("lms:assets:manage", "LMS"), multerUpload.array("files", 10), AssetsController.uploadFiles);
assetsSubRouter.post("/upload-chunk", requirePermission("lms:assets:manage", "LMS"), multerUpload.single("chunk"), AssetsController.uploadChunk);
assetsSubRouter.post("/", requirePermission("lms:assets:manage", "LMS"), AssetsController.createMediaAsset);
assetsSubRouter.patch("/:id", requirePermission("lms:assets:manage", "LMS"), AssetsController.updateMediaAsset);
assetsSubRouter.delete("/:id", requirePermission("lms:assets:manage", "LMS"), AssetsController.deleteMediaAsset);
assetsSubRouter.post("/bulk-delete", requirePermission("lms:assets:manage", "LMS"), AssetsController.bulkDeleteAssets);
assetsSubRouter.post("/sync-bunny", requirePermission("lms:assets:manage", "LMS"), AssetsController.syncBunnyVideo);

// Direct Bunny.net TUS Resumable Upload routes
assetsSubRouter.post("/direct-upload-init", requirePermission("lms:assets:manage", "LMS"), AssetsController.initiateDirectUpload);
assetsSubRouter.post("/direct-upload-complete", requirePermission("lms:assets:manage", "LMS"), AssetsController.completeDirectUpload);
assetsSubRouter.get("/check-status/:id", requirePermission("lms:assets:manage", "LMS"), AssetsController.checkAssetStatus);

