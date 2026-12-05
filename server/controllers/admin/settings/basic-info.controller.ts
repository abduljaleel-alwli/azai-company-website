import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import { persistSettings } from '../../../services/admin/settings/settings.service.js';
import { saveIdempotency } from '../../../middlewares/admin/idempotency.js';

export const updateBasicInfo = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const updateData = req.body;
    const ip = req.ip || req.connection?.remoteAddress || 'UNKNOWN';
    const userAgent = req.headers['user-agent'] || 'UNKNOWN';
    
    const s = await persistSettings(req.user?.id, ip as string, userAgent, updateData, 'UPDATE_GENERAL_SETTINGS');
    saveIdempotency(req, s);
    res.json(s);
  } catch (error) {
    next(error);
  }
};
