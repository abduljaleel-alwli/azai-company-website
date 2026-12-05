import { Request, Response } from 'express';
import { NotificationService } from '../../services/notification.service.js';

export class NotificationController {
  /**
   * GET /api/admin/notifications
   */
  static async getNotifications(req: Request, res: Response) {
    try {
      const unreadOnly = req.query.unreadOnly === 'true';
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const type = req.query.type as string | undefined;

      const result = await NotificationService.getAdminNotifications({ unreadOnly, limit, page, type });
      return res.json(result);
    } catch (error: any) {
      console.error('[NotificationController] Error getting notifications:', error);
      return res.status(500).json({ error: 'حدث خطأ أثناء جلب الإشعارات' });
    }
  }

  /**
   * PATCH /api/admin/notifications/:id/read
   */
  static async markAsRead(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const notification = await NotificationService.markAsRead(id);
      return res.json({ success: true, notification });
    } catch (error: any) {
      console.error('[NotificationController] Error marking as read:', error);
      return res.status(500).json({ error: 'تعذر تحديث حالة الإشعار' });
    }
  }

  /**
   * POST /api/admin/notifications/read-all
   */
  static async markAllAsRead(req: Request, res: Response) {
    try {
      await NotificationService.markAllAsRead();
      return res.json({ success: true, message: 'تم تعليم جميع الإشعارات كمقروءة' });
    } catch (error: any) {
      console.error('[NotificationController] Error marking all as read:', error);
      return res.status(500).json({ error: 'تعذر تعليم جميع الإشعارات كمقروءة' });
    }
  }

  /**
   * DELETE /api/admin/notifications
   */
  static async clearAll(req: Request, res: Response) {
    try {
      await NotificationService.clearAll();
      return res.json({ success: true, message: 'تم مسح جميع الإشعارات بنجاح' });
    } catch (error: any) {
      console.error('[NotificationController] Error clearing notifications:', error);
      return res.status(500).json({ error: 'تعذر مسح الإشعارات' });
    }
  }
}
