import { api } from './api';

export const notificationApi = {
  async list(params = {}) {
    const res = await api.get('/notifications', { params });
    return res.data.data;
  },
  async unreadCount() {
    const res = await api.get('/notifications/unread-count');
    return res.data.data.unreadCount;
  },
  async markRead(notificationId) {
    await api.patch(`/notifications/${notificationId}/read`);
  },
  async markAllRead() {
    await api.post('/notifications/read-all');
  },
};
