import prisma from '../models/prisma.js';

export interface CreateNotificationInput {
  userId?: string | null;
  title: string;
  desc: string;
  type?: 'ORDER' | 'MESSAGE' | 'SYSTEM' | 'USER' | 'AUDIT' | 'INFO';
  link?: string;
  metadata?: any;
}

/**
  * High-performance Notification Service
  */
export class NotificationService {
  /**
   * Create a new notification entry in the DB
   */
  static async createNotification(data: CreateNotificationInput) {
    try {
      const notification = await prisma.notification.create({
        data: {
          userId: data.userId || null,
          title: data.title,
          desc: data.desc,
          type: data.type || 'INFO',
          link: data.link || null,
          metadata: data.metadata ? JSON.stringify(data.metadata) : null,
        },
      });
      return notification;
    } catch (error) {
      console.error('[NotificationService] Error creating notification:', error);
      return null;
    }
  }

  /**
   * Fetch paginated notifications and total unread count in a single efficient query batch
   */
  static async getAdminNotifications(options: { unreadOnly?: boolean; limit?: number; page?: number; type?: string } = {}) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(Math.max(1, options.limit || 20), 100);
    const skip = (page - 1) * limit;

    // Auto-seed if empty so the notification panel works instantly with live data
    const totalCount = await prisma.notification.count();
    if (totalCount === 0) {
      await this.syncExistingDataToNotifications();
    }

    const whereCondition: any = {};
    if (options.unreadOnly) {
      whereCondition.isRead = false;
    }
    if (options.type) {
      whereCondition.type = options.type;
    }

    const [notifications, filteredCount, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: whereCondition,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where: whereCondition }),
      prisma.notification.count({ where: { isRead: false } }),
    ]);

    const totalPages = Math.ceil(filteredCount / limit) || 1;

    return {
      notifications: notifications.map(n => ({
        ...n,
        metadata: n.metadata ? JSON.parse(n.metadata) : null,
      })),
      unreadCount,
      pagination: {
        total: filteredCount,
        totalPages,
        page,
        limit,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  /**
   * Mark a single notification as read
   */
  static async markAsRead(id: string) {
    return prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead() {
    return prisma.notification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });
  }

  /**
   * Delete or clear all notifications
   */
  static async clearAll() {
    return prisma.notification.deleteMany({});
  }

  /**
   * Backfill recent Orders, Messages, and Audit Logs into Notifications table
   * executed only once if table is empty.
   */
  private static async syncExistingDataToNotifications() {
    try {
      const [recentOrders, recentMessages, recentLogs] = await Promise.all([
        prisma.order.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, orderNumber: true, grandTotal: true, createdAt: true },
        }),
        prisma.message.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, name: true, subject: true, createdAt: true, isRead: true },
        }),
        prisma.auditLog.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, action: true, details: true, createdAt: true },
        }),
      ]);

      const notificationItems: any[] = [];

      recentOrders.forEach(o => {
        notificationItems.push({
          title: `طلب جديد #${o.orderNumber || '0000'}`,
          desc: `تم استلام طلب جديد بقيمة ${o.grandTotal} $`,
          type: 'ORDER',
          link: '/admin/orders',
          isRead: false,
          createdAt: o.createdAt,
        });
      });

      recentMessages.forEach(m => {
        notificationItems.push({
          title: `رسالة جديدة من ${m.name}`,
          desc: m.subject || 'رسالة استفسار من نموذج التواصل',
          type: 'MESSAGE',
          link: '/admin/messages',
          isRead: m.isRead,
          createdAt: m.createdAt,
        });
      });

      recentLogs.forEach(l => {
        notificationItems.push({
          title: `إجراء نظام: ${l.action}`,
          desc: l.details || 'تم تنفيذ إجراء في اللوحة',
          type: 'AUDIT',
          link: '/admin/activity',
          isRead: true,
          createdAt: l.createdAt,
        });
      });

      if (notificationItems.length > 0) {
        await prisma.notification.createMany({
          data: notificationItems,
        });
      }
    } catch (err) {
      console.error('[NotificationService] Sync failed:', err);
    }
  }
}
