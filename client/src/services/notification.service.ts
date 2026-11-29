import api from './api.js';
import type { ApiResponse, InAppNotification } from '../types/index.js';

export async function getNotifications(limit: number = 50): Promise<ApiResponse<InAppNotification[]>> {
  const { data } = await api.get('/notifications', { params: { limit } });
  return data;
}

export async function getUnreadNotificationCount(): Promise<ApiResponse<{ unread_count: number }>> {
  const { data } = await api.get('/notifications/unread-count');
  return data;
}

export async function markNotificationAsRead(id: number): Promise<ApiResponse<void>> {
  const { data } = await api.patch(`/notifications/${id}/read`);
  return data;
}

export async function markAllNotificationsAsRead(): Promise<ApiResponse<{ updated_count: number }>> {
  const { data } = await api.patch('/notifications/read-all');
  return data;
}

export async function deleteNotification(id: number): Promise<ApiResponse<void>> {
  const { data } = await api.delete(`/notifications/${id}`);
  return data;
}
