import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import { saveIdempotency } from '../../../middlewares/admin/idempotency.js';
import { getInfrastructureSettings, persistInfrastructureSettings } from '../../../services/admin/settings/infrastructure.service.js';

const ALLOWED_SELECT_FIELDS = [
  'smtpHost', 'smtpPort', 'smtpUser', 'emailFrom',
  'storageProvider', 's3Bucket', 's3Region', 's3AccessKey', 'webhookUrl'
];

export const getInfrastructure = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    let requestedFields: string[] = [];
    if (req.query.fields && typeof req.query.fields === 'string') {
      requestedFields = req.query.fields.split(',').map(f => f.trim());
    }

    const s = await getInfrastructureSettings(requestedFields);
    res.json(s);
  } catch (error) {
    next(error);
  }
};

export const updateInfrastructure = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const rawUpdateData = req.body;
    
    // Filter req.body to prevent mass assignment (Data Leakage / Security)
    const updateData: any = {};
    const allowedUpdateFields = [
      'smtpHost', 'smtpPort', 'smtpUser', 'smtpPass', 'emailFrom',
      'storageProvider', 's3Bucket', 's3Region', 's3AccessKey', 's3SecretKey',
      'webhookUrl', 'webhookSecret'
    ];
    
    for (const field of allowedUpdateFields) {
      if (rawUpdateData[field] !== undefined) {
        // Simple type casting for smtpPort if needed
        if (field === 'smtpPort' && typeof rawUpdateData[field] === 'string') {
          const parsed = parseInt(rawUpdateData[field], 10);
          updateData[field] = isNaN(parsed) ? null : parsed;
        } else {
          updateData[field] = rawUpdateData[field];
        }
      }
    }

    const ip = req.ip || req.connection?.remoteAddress || 'UNKNOWN';
    const userAgent = req.headers['user-agent'] || 'UNKNOWN';
    
    const s = await persistInfrastructureSettings(req.user?.id, ip as string, userAgent, updateData);
    saveIdempotency(req, s);
    res.json(s);
  } catch (error) {
    next(error);
  }
};

