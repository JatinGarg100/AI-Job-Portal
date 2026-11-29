import { Request, Response } from 'express';
import {
  getNotificationsByUser,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from '../models/notification.model.js';

function parseId(param: string | string[] | undefined): number | null {
  if (!param) return null;
  const raw = Array.isArray(param) ? param[0] : param;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * GET /api/notifications
 * Retrieves notifications for the authenticated user.
 */
export async function getNotificationsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const limit = req.query.limit ? Math.min(Number(req.query.limit) || 50, 100) : 50;
    const notifications = await getNotificationsByUser(userId, limit);

    res.json({
      success: true,
      data: notifications,
    });
  } catch (err) {
    throw err;
  }
}

/**
 * GET /api/notifications/unread-count
 * Returns the unread notification count for the authenticated user.
 */
export async function getUnreadCountHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const count = await getUnreadNotificationCount(userId);

    res.json({
      success: true,
      data: {
        unread_count: count,
      },
    });
  } catch (err) {
    throw err;
  }
}

/**
 * PATCH /api/notifications/:id/read
 * Marks a specific notification as read.
 */
export async function markReadHandler(req: Request, res: Response): Promise<void> {
  try {
    const notificationId = parseId(req.params.id);
    if (notificationId === null) {
      res.status(400).json({ success: false, message: 'Invalid notification ID.' });
      return;
    }

    const userId = req.user!.id;
    const updated = await markNotificationAsRead(notificationId, userId);

    if (!updated) {
      res.status(404).json({ success: false, message: 'Notification not found.' });
      return;
    }

    res.json({
      success: true,
      message: 'Notification marked as read.',
    });
  } catch (err) {
    throw err;
  }
}

/**
 * PATCH /api/notifications/read-all
 * Marks all notifications as read for the authenticated user.
 */
export async function markAllReadHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const updatedCount = await markAllNotificationsAsRead(userId);

    res.json({
      success: true,
      message: 'All notifications marked as read.',
      data: {
        updated_count: updatedCount,
      },
    });
  } catch (err) {
    throw err;
  }
}

/**
 * DELETE /api/notifications/:id
 * Deletes a notification.
 */
export async function deleteNotificationHandler(req: Request, res: Response): Promise<void> {
  try {
    const notificationId = parseId(req.params.id);
    if (notificationId === null) {
      res.status(400).json({ success: false, message: 'Invalid notification ID.' });
      return;
    }

    const userId = req.user!.id;
    const deleted = await deleteNotification(notificationId, userId);

    if (!deleted) {
      res.status(404).json({ success: false, message: 'Notification not found.' });
      return;
    }

    res.json({
      success: true,
      message: 'Notification deleted.',
    });
  } catch (err) {
    throw err;
  }
}
