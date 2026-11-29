import pool from '../config/database.js';
import { RowDataPacket, OkPacket } from 'mysql2/promise';

export interface NotificationRow extends RowDataPacket {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  related_application_id: number | null;
  is_read: number;
  created_at: Date;
}

/**
 * Creates a new in-app notification for a user.
 */
export async function createNotification(
  userId: number,
  title: string,
  message: string,
  type: string = 'application_status_changed',
  relatedApplicationId: number | null = null
): Promise<NotificationRow> {
  const [result] = await pool.query<OkPacket>(
    `INSERT INTO notifications
       (user_id, title, message, type, related_application_id, is_read)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [userId, title, message, type, relatedApplicationId]
  );

  const [rows] = await pool.query<NotificationRow[]>(
    'SELECT * FROM notifications WHERE id = ?',
    [result.insertId]
  );
  return rows[0];
}

/**
 * Retrieves notifications for an authenticated user, newest first.
 */
export async function getNotificationsByUser(
  userId: number,
  limit: number = 50
): Promise<NotificationRow[]> {
  const [rows] = await pool.query<NotificationRow[]>(
    `SELECT
       id,
       user_id,
       title,
       message,
       type,
       related_application_id,
       is_read,
       created_at
     FROM notifications
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [userId, limit]
  );
  return rows;
}

/**
 * Returns count of unread notifications for a user.
 */
export async function getUnreadNotificationCount(userId: number): Promise<number> {
  const [rows] = await pool.query<Array<{ unread_count: number } & RowDataPacket>>(
    `SELECT COUNT(*) AS unread_count
     FROM notifications
     WHERE user_id = ? AND is_read = 0`,
    [userId]
  );
  return rows[0]?.unread_count ?? 0;
}

/**
 * Marks a single notification as read, ensuring ownership.
 */
export async function markNotificationAsRead(
  notificationId: number,
  userId: number
): Promise<boolean> {
  const [result] = await pool.query<OkPacket>(
    `UPDATE notifications
     SET is_read = 1
     WHERE id = ? AND user_id = ?`,
    [notificationId, userId]
  );
  return result.affectedRows > 0;
}

/**
 * Marks all unread notifications as read for an authenticated user.
 */
export async function markAllNotificationsAsRead(userId: number): Promise<number> {
  const [result] = await pool.query<OkPacket>(
    `UPDATE notifications
     SET is_read = 1
     WHERE user_id = ? AND is_read = 0`,
    [userId]
  );
  return result.affectedRows;
}

/**
 * Deletes a notification, ensuring ownership.
 */
export async function deleteNotification(
  notificationId: number,
  userId: number
): Promise<boolean> {
  const [result] = await pool.query<OkPacket>(
    `DELETE FROM notifications
     WHERE id = ? AND user_id = ?`,
    [notificationId, userId]
  );
  return result.affectedRows > 0;
}
