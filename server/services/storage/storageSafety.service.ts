import { FileSafetyService } from "../fileSafety.service.js";
import type { FileReferenceCheckResult, EntityReference } from "../fileSafety.service.js";

export { FileSafetyService };
export type { FileReferenceCheckResult, EntityReference };

/**
 * StorageSafetyService acts as an alias / facade for the Centralized Platform File Safety Guard (FileSafetyService)
 */
export const StorageSafetyService = FileSafetyService;
export default StorageSafetyService;
