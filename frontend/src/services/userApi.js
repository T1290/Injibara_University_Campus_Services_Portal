import { api } from './api';

export const userApi = {
  async getProfile() {
    const res = await api.get('/users/me/profile');
    return res.data.data.profile;
  },

  async updateProfile(payload) {
    const res = await api.patch('/users/me/profile', payload);
    return res.data.data.profile;
  },

  async uploadAvatar(file) {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await api.post('/users/me/profile/avatar', formData);
    return res.data.data.profile;
  },

  async removeAvatar() {
    const res = await api.delete('/users/me/profile/avatar');
    return res.data.data.profile;
  },

  async fetchAvatarBlob(version) {
    const res = await api.get('/users/me/profile/avatar', {
      // Version parameter busts caches after a replacement.
      params: version ? { v: version } : undefined,
      responseType: 'blob',
    });
    return res.data;
  },

  async getSettings() {
    const res = await api.get('/users/me/settings');
    return res.data.data.settings;
  },

  async updateSettings(payload) {
    const res = await api.patch('/users/me/settings', payload);
    return res.data.data.settings;
  },
};
