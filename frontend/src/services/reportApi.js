import { api } from './api';

export const reportApi = {
  async getOverview(params = {}) {
    const res = await api.get('/reports/overview', { params });
    return res.data.data;
  },
  async getAssignments(params = {}) {
    const res = await api.get('/reports/assignments', { params });
    return res.data.data;
  },
  async getResolutionPerformance(params = {}) {
    const res = await api.get('/reports/resolution-performance', { params });
    return res.data.data;
  },
  async getTechnicianPerformance(params = {}) {
    const res = await api.get('/reports/technician-performance', { params });
    return res.data.data;
  },
  async getServicePerformance(params = {}) {
    const res = await api.get('/reports/service-performance', { params });
    return res.data.data;
  },
  async getRequests(params = {}) {
    const res = await api.get('/reports/requests', { params });
    return res.data.data;
  },
};
