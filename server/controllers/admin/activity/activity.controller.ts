import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import { getActivities, getActivityById } from '../../../services/admin/activity/activity.service.js';
import { activityQuerySchema } from '../../../validations/admin/activity/activity.validation.js';

export const getActivityLogs = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const query = activityQuerySchema.parse(req.query);
    const result = await getActivities(
      query.page,
      query.limit,
      query.search,
      query.action,
      query.startDate,
      query.endDate,
      query.userId
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const getActivityLogById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!id || typeof id !== 'string') {
      return res.status(400).json({ message: 'Invalid log ID format' });
    }
    
    const result = await getActivityById(id);
    if (!result) {
      return res.status(404).json({ message: 'Audit log not found' });
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
};
