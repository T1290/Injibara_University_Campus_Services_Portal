import { api } from './api';

const encodePathId = (id) => encodeURIComponent(id);

function withRequestConfig(params, signal) {
  const config = {};
  if (params !== undefined) config.params = params;
  if (signal) config.signal = signal;
  return config;
}

export const notificationApi = {
  async list(params = {}, options = {}) {
    const res = await api.get(
      '/notifications',
      withRequestConfig(params, options.signal),
    );
    return res?.data?.data ?? {};
  },

  async unreadCount(options = {}) {
    const res = await api.get(
      '/notifications/unread-count',
      withRequestConfig(undefined, options.signal),
    );
    const count = res?.data?.data?.unreadCount;
    return typeof count === 'number' && Number.isFinite(count) ? count : Number(count) || 0;
  },

  async markRead(notificationId) {
    await api.patch(`/notifications/${encodePathId(notificationId)}/read`);
  },

  async markAllRead() {
    await api.post('/notifications/read-all');
  },
};