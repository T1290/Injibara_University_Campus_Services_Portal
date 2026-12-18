import { api } from './api';

export const noticeApi = {
  async listActive(options = {}) {
    const config = options.signal ? { signal: options.signal } : undefined;
    const res = await api.get('/notices', config);
    const notices = res?.data?.data?.notices;
    return Array.isArray(notices) ? notices : [];
  },
};