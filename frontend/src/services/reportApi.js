import { api } from './api';

async function fetchReport(path, params = {}, options = {}) {
  const config = { params };
  if (options?.signal) {
    config.signal = options.signal;
  }
  const res = await api.get(path, config);
  return res?.data?.data ?? {};
}

export const reportApi = {
  getOverview(params = {}, options = {}) {
    return fetchReport('/reports/overview', params, options);
  },

  getAssignments(params = {}, options = {}) {
    return fetchReport('/reports/assignments', params, options);
  },

  getResolutionPerformance(params = {}, options = {}) {
    return fetchReport('/reports/resolution-performance', params, options);
  },

  getTechnicianPerformance(params = {}, options = {}) {
    return fetchReport('/reports/technician-performance', params, options);
  },

  getServicePerformance(params = {}, options = {}) {
    return fetchReport('/reports/service-performance', params, options);
  },

  getRequests(params = {}, options = {}) {
    return fetchReport('/reports/requests', params, options);
  },
};