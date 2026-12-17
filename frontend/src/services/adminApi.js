import { api } from './api';
import { parseNoticeListPayload } from '../utils/notices';
export const adminApi = {
    async getOverview() {
        const res = await api.get('/admin/overview');
        return res.data.data;
    },
    async listRoles() {
        const res = await api.get('/admin/roles');
        return res.data.data.roles;
    },
    async listUsers(params) {
        const res = await api.get('/admin/users', { params });
        return res.data.data;
    },
    async getUserDetail(userId) {
        const res = await api.get(`/admin/users/${userId}`);
        return res.data.data;
    },
    async createUser(payload) {
        const res = await api.post('/admin/users', payload);
        return res.data.data.user;
    },
    async updateUser(userId, payload) {
        const res = await api.patch(`/admin/users/${userId}`, payload);
        return res.data.data.user;
    },
    async updateUserStatus(userId, status) {
        const res = await api.patch(`/admin/users/${userId}/status`, { status });
        return res.data.data.user;
    },
    async updateUserRoles(userId, roleCodes) {
        const res = await api.put(`/admin/users/${userId}/roles`, { roleCodes });
        return res.data.data.user;
    },
    async issuePasswordReset(userId) {
        const res = await api.post(`/admin/users/${userId}/password-reset`, {});
        return res.data.data;
    },
    async invalidatePasswordReset(resetCodeId, reason) {
        await api.post(`/admin/password-resets/${resetCodeId}/invalidate`, { reason });
    },
    async listRequests(params) {
        const res = await api.get('/admin/requests', { params });
        return res.data.data;
    },
    async getRequestDetail(requestId) {
        const res = await api.get(`/admin/requests/${requestId}`);
        return res.data.data.request;
    },
    async listCategories() {
        const res = await api.get('/admin/categories');
        return res.data.data.categories;
    },
    async createCategory(payload) {
        const res = await api.post('/admin/categories', payload);
        return res.data.data.category;
    },
    async updateCategory(categoryId, payload) {
        const res = await api.patch(`/admin/categories/${categoryId}`, payload);
        return res.data.data.category;
    },
    async listServices() {
        const res = await api.get('/admin/services');
        return res.data.data.services;
    },
    async createService(payload) {
        const res = await api.post('/admin/services', payload);
        return res.data.data.service;
    },
    async updateService(serviceId, payload) {
        const res = await api.patch(`/admin/services/${serviceId}`, payload);
        return res.data.data.service;
    },
    async listTeams() {
        const res = await api.get('/admin/teams');
        return res.data.data.teams;
    },
    async createTeam(payload) {
        const res = await api.post('/admin/teams', payload);
        return res.data.data.team;
    },
    async updateTeam(teamId, payload) {
        const res = await api.patch(`/admin/teams/${teamId}`, payload);
        return res.data.data.team;
    },
    async listLocations() {
        const res = await api.get('/admin/locations');
        return res.data.data.locations;
    },
    async createLocation(payload) {
        const res = await api.post('/admin/locations', payload);
        return res.data.data.location;
    },
    async updateLocation(locationId, payload) {
        const res = await api.patch(`/admin/locations/${locationId}`, payload);
        return res.data.data.location;
    },
    async listNotices(params = {}) {
        const res = await api.get('/admin/notices', { params });
        return parseNoticeListPayload(res.data.data);
    },
    async createNotice(payload) {
        const res = await api.post('/admin/notices', payload);
        return res.data.data.notice;
    },
    async updateNotice(noticeId, payload) {
        const res = await api.patch(`/admin/notices/${noticeId}`, payload);
        return res.data.data.notice;
    },
    async publishNotice(noticeId, isPublished) {
        const res = await api.patch(`/admin/notices/${noticeId}/publish`, { isPublished });
        return res.data.data.notice;
    },
    async listAuditLogs(params) {
        const res = await api.get('/admin/audit-logs', {
            params,
        });
        return res.data.data;
    },
    async getReports(params) {
        const res = await api.get('/admin/reports', { params });
        return res.data.data;
    },
    async exportReportsCsv(params) {
        const res = await api.get('/admin/reports/export', {
            params,
            responseType: 'blob',
        });
        return res.data;
    },
    async listNotifications(params) {
        const res = await api.get('/notifications', { params });
        return res.data.data;
    },
    async markNotificationRead(notificationId) {
        await api.patch(`/notifications/${notificationId}/read`);
    },
    async markAllNotificationsRead() {
        await api.post('/notifications/read-all');
    },
    async changePassword(payload) {
        const res = await api.post('/auth/change-password', payload);
        return res.data.data;
    },
};
