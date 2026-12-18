import { api } from './api';
import { parseNoticeListPayload } from '../utils/notices';

function unwrapData(res) {
  return res?.data?.data ?? {};
}

function unwrapField(res, key) {
  return res?.data?.data?.[key];
}

function unwrapList(res, key) {
  const value = res?.data?.data?.[key];
  return Array.isArray(value) ? value : [];
}

function withRequestConfig(params, signal) {
  const config = {};
  if (params !== undefined) config.params = params;
  if (signal) config.signal = signal;
  return config;
}

export const adminApi = {
  async getOverview(options = {}) {
    const res = await api.get('/admin/overview', withRequestConfig(undefined, options.signal));
    return unwrapData(res);
  },

  async listRoles(options = {}) {
    const res = await api.get('/admin/roles', withRequestConfig(undefined, options.signal));
    return unwrapList(res, 'roles');
  },

  async listUsers(params, options = {}) {
    const res = await api.get('/admin/users', withRequestConfig(params, options.signal));
    return unwrapData(res);
  },

  async getUserDetail(userId, options = {}) {
    const res = await api.get(
      `/admin/users/${userId}`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapData(res);
  },

  async createUser(payload) {
    const res = await api.post('/admin/users', payload);
    return unwrapField(res, 'user');
  },

  async updateUser(userId, payload) {
    const res = await api.patch(`/admin/users/${userId}`, payload);
    return unwrapField(res, 'user');
  },

  async updateUserStatus(userId, status) {
    const res = await api.patch(`/admin/users/${userId}/status`, { status });
    return unwrapField(res, 'user');
  },

  async updateUserRoles(userId, roleCodes) {
    const res = await api.put(`/admin/users/${userId}/roles`, { roleCodes });
    return unwrapField(res, 'user');
  },

  async createResetLink(userId) {
    const res = await api.post(`/admin/users/${userId}/reset-link`, {});
    return unwrapData(res);
  },

  async listRecoveryRequests(params = {}) {
    const res = await api.get('/admin/password-recovery-requests', { params });
    return unwrapData(res);
  },

  async getRecoveryRequest(requestId) {
    const res = await api.get(`/admin/password-recovery-requests/${requestId}`);
    return unwrapField(res, 'recoveryRequest');
  },

  async updateRecoveryRequest(requestId, payload) {
    const res = await api.patch(`/admin/password-recovery-requests/${requestId}`, payload);
    return unwrapField(res, 'recoveryRequest');
  },

  async listRequests(params, options = {}) {
    const res = await api.get('/admin/requests', withRequestConfig(params, options.signal));
    return unwrapData(res);
  },

  async getRequestDetail(requestId, options = {}) {
    const res = await api.get(
      `/admin/requests/${requestId}`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapField(res, 'request');
  },

  async listCategories(options = {}) {
    const res = await api.get(
      '/admin/categories',
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'categories');
  },

  async createCategory(payload) {
    const res = await api.post('/admin/categories', payload);
    return unwrapField(res, 'category');
  },

  async updateCategory(categoryId, payload) {
    const res = await api.patch(`/admin/categories/${categoryId}`, payload);
    return unwrapField(res, 'category');
  },

  async listServices(options = {}) {
    const res = await api.get('/admin/services', withRequestConfig(undefined, options.signal));
    return unwrapList(res, 'services');
  },

  async createService(payload) {
    const res = await api.post('/admin/services', payload);
    return unwrapField(res, 'service');
  },

  async updateService(serviceId, payload) {
    const res = await api.patch(`/admin/services/${serviceId}`, payload);
    return unwrapField(res, 'service');
  },

  async listTeams(options = {}) {
    const res = await api.get('/admin/teams', withRequestConfig(undefined, options.signal));
    return unwrapList(res, 'teams');
  },

  async createTeam(payload) {
    const res = await api.post('/admin/teams', payload);
    return unwrapField(res, 'team');
  },

  async updateTeam(teamId, payload) {
    const res = await api.patch(`/admin/teams/${teamId}`, payload);
    return unwrapField(res, 'team');
  },

  async listLocations(options = {}) {
    const res = await api.get(
      '/admin/locations',
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'locations');
  },

  async createLocation(payload) {
    const res = await api.post('/admin/locations', payload);
    return unwrapField(res, 'location');
  },

  async updateLocation(locationId, payload) {
    const res = await api.patch(`/admin/locations/${locationId}`, payload);
    return unwrapField(res, 'location');
  },

  async listNotices(params = {}, options = {}) {
    const res = await api.get('/admin/notices', withRequestConfig(params, options.signal));
    return parseNoticeListPayload(unwrapData(res));
  },

  async createNotice(payload) {
    const res = await api.post('/admin/notices', payload);
    return unwrapField(res, 'notice');
  },

  async updateNotice(noticeId, payload) {
    const res = await api.patch(`/admin/notices/${noticeId}`, payload);
    return unwrapField(res, 'notice');
  },

  async publishNotice(noticeId, isPublished) {
    const res = await api.patch(`/admin/notices/${noticeId}/publish`, { isPublished });
    return unwrapField(res, 'notice');
  },

  async listAuditLogs(params, options = {}) {
    const res = await api.get('/admin/audit-logs', withRequestConfig(params, options.signal));
    return unwrapData(res);
  },

  async getReports(params, options = {}) {
    const res = await api.get('/admin/reports', withRequestConfig(params, options.signal));
    return unwrapData(res);
  },

  async exportReportsCsv(params, options = {}) {
    const res = await api.get('/admin/reports/export', {
      ...withRequestConfig(params, options.signal),
      responseType: 'blob',
    });
    return res.data;
  },

  async listNotifications(params, options = {}) {
    const res = await api.get('/notifications', withRequestConfig(params, options.signal));
    return unwrapData(res);
  },

  async markNotificationRead(notificationId) {
    await api.patch(`/notifications/${notificationId}/read`);
  },

  async markAllNotificationsRead() {
    await api.post('/notifications/read-all');
  },

  async changePassword(payload) {
    const res = await api.post('/auth/change-password', payload);
    return unwrapData(res);
  },
};