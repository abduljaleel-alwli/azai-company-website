import { Router } from "express";
import { PlatformAssetsController, multerUpload } from "../../controllers/admin/platformAssets.controller.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";

export const router = Router();

// Platform Assets Operations Protected by Hybrid RBAC
router.get("/", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.getMediaAssets);
router.get("/stats", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.getStats);
router.post("/upload", requirePermission("lms:assets:manage", "LMS"), multerUpload.array("files", 20), PlatformAssetsController.uploadFiles);
router.post("/upload-chunk", requirePermission("lms:assets:manage", "LMS"), multerUpload.single("chunk"), PlatformAssetsController.uploadChunk);
router.post("/", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.createMediaAsset);
router.patch("/:id", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.updateMediaAsset);
router.put("/:id", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.updateMediaAsset);
router.delete("/bulk", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.bulkDeleteAssets);
router.post("/bulk-delete", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.bulkDeleteAssets);
router.delete("/:id", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.deleteMediaAsset);
router.post("/sync-bunny", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.syncBunnyVideo);

// Direct Bunny TUS Resumable Upload Helper Endpoints
router.post("/direct-upload-init", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.initiateDirectUpload);
router.post("/direct-upload-complete", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.completeDirectUpload);
router.get("/check-status/:id", requirePermission("lms:assets:manage", "LMS"), PlatformAssetsController.checkAssetStatus);


