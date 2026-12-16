import { api } from './api';

export const noticeApi = {
  async listActive() {
    const res = await api.get('/notices');
    return res.data.data.notices;
  },
};
