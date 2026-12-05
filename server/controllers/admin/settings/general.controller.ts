import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import { getPrivateSettingsCached } from '../../../routes/store.js';

// DTO Pattern for Admin Settings
const formatAdminSettingsDTO = (settings: any, requestedFields?: string[]) => {
  if (!settings) return null;
  
  // Clone to avoid mutating original cache
  const dto: any = { ...settings };

  if (!requestedFields || requestedFields.length === 0) {
    // If no fields specified, return a minimal safe subset to prevent Over-fetching by default
    return {
      siteName: dto.siteName,
      maintenanceMode: dto.maintenanceMode
    };
  }

  // Selective Eager Loading / Field Selection (Principle of Least Privilege)
  const filteredDto: any = {};
  for (const field of requestedFields) {
    if (field in dto) {
      filteredDto[field] = dto[field];
    }
  }
  return filteredDto;
};

export const getSettingsState = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const s = await getPrivateSettingsCached();
    
    // Parse fields query parameter (e.g. ?fields=siteName,logo,maintenanceMode)
    let requestedFields: string[] = [];
    if (req.query.fields && typeof req.query.fields === 'string') {
      requestedFields = req.query.fields.split(',').map(f => f.trim());
    }

    const safeSettings = formatAdminSettingsDTO(s, requestedFields);
    
    res.json(safeSettings);
  } catch (error) {
    next(error);
  }
};

