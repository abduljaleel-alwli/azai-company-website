import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import { persistSettings, verifySudoPassword } from '../../../services/admin/settings/settings.service.js';
import { saveIdempotency } from '../../../middlewares/admin/idempotency.js';

export const updateControl = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const updateData = req.body;
    const actionName = req.body.maintenanceMode ? 'ENABLE_MAINTENANCE_MODE' : 
                      (req.body.pauseOrders ? 'PAUSE_ORDERS' : 'UPDATE_CONTROL_CENTER');
                      
    const ip = req.ip || req.connection?.remoteAddress || 'UNKNOWN';
    const userAgent = req.headers['user-agent'] || 'UNKNOWN';

    const s = await persistSettings(req.user?.id, ip as string, userAgent, updateData, actionName);
    saveIdempotency(req, s);
    res.json(s);
  } catch (error) {
    next(error);
  }
};
