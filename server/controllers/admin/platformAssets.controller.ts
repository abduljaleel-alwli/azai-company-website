import { AssetsController, multerUpload } from "../../modules/lms/assets/assets.controller.js";

/**
 * Controller dedicated to Platform General Assets (أصول المنصة العامة)
 */
export const PlatformAssetsController = {
  getMediaAssets: AssetsController.getMediaAssets,
  getStats: AssetsController.getStats,
  uploadFiles: AssetsController.uploadFiles,
  uploadChunk: AssetsController.uploadChunk,
  createMediaAsset: AssetsController.createMediaAsset,
  updateMediaAsset: AssetsController.updateMediaAsset,
  deleteMediaAsset: AssetsController.deleteMediaAsset,
  bulkDeleteAssets: AssetsController.bulkDeleteAssets,
  syncBunnyVideo: AssetsController.syncBunnyVideo,
  initiateDirectUpload: AssetsController.initiateDirectUpload,
  completeDirectUpload: AssetsController.completeDirectUpload,
  checkAssetStatus: AssetsController.checkAssetStatus,
};

export { multerUpload };
