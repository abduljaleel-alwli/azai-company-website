import { Router } from 'express';
import { NotificationController } from '../../controllers/admin/notification.controller.js';

const router = Router();

router.get('/', NotificationController.getNotifications);
router.patch('/:id/read', NotificationController.markAsRead);
router.post('/read-all', NotificationController.markAllAsRead);
router.delete('/', NotificationController.clearAll);

export { router as notificationRouter };
