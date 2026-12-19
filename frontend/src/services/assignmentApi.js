import { api } from './api';

/**
 * @typedef {{ serviceTeamId: string, assignedToUserId: string, assignmentNote?: string | null }} AssignmentPayload
 * @typedef {AssignmentPayload & { reason: string }} ReassignmentPayload
 * @typedef {{ reason: string }} DeclineAssignmentPayload
 * @typedef {{ title: string, description: string, categoryId: string, locationText: string, campusLocationId?: string | null, priority?: 'LOW' | 'MEDIUM' | 'HIGH' }} ServiceRequestPayload
 */

const encodePathId = (id) => encodeURIComponent(id);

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

export const assignmentApi = {
  /** @param {ServiceRequestPayload} payload */
  async createRequest(payload) {
    const res = await api.post('/requests', payload);
    return unwrapField(res, 'request');
  },

  async uploadRequestAttachments(requestId, files) {
    const formData = new FormData();
    for (const file of files ?? []) {
      formData.append('files', file);
    }
    const res = await api.post(
      `/requests/${encodePathId(requestId)}/attachments`,
      formData,
    );
    return unwrapList(res, 'attachments');
  },

  async downloadRequestAttachment(requestId, attachmentId, fallbackName) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}/attachments/${encodePathId(attachmentId)}/download`,
      { responseType: 'blob' },
    );
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackName || 'attachment';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async listRequests(params, options = {}) {
    const res = await api.get('/requests', withRequestConfig(params, options.signal));
    return unwrapData(res);
  },

  async getRequestDetail(requestId, options = {}) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapField(res, 'request');
  },

  async updateRequest(requestId, payload) {
    const res = await api.patch(`/requests/${encodePathId(requestId)}`, payload);
    return unwrapField(res, 'request');
  },

  async listCategories(options = {}) {
    const res = await api.get(
      '/catalog/categories',
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'categories');
  },

  async listServices(categoryId, options = {}) {
    const res = await api.get(
      '/catalog/services',
      withRequestConfig(categoryId ? { categoryId } : undefined, options.signal),
    );
    return unwrapList(res, 'services');
  },

  async listLocations(options = {}) {
    const res = await api.get(
      '/catalog/locations',
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'locations');
  },

  async listTeams(options = {}) {
    const res = await api.get(
      '/catalog/teams',
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'teams');
  },

  async listTeamTechnicians(teamId, options = {}) {
    const res = await api.get(
      `/catalog/teams/${encodePathId(teamId)}/technicians`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'technicians');
  },

  /** @param {AssignmentPayload} payload */
  async assignRequest(requestId, payload) {
    const res = await api.post(
      `/requests/${encodePathId(requestId)}/assignments`,
      payload,
    );
    return unwrapField(res, 'assignment');
  },

  /** @param {ReassignmentPayload} payload */
  async reassignRequest(requestId, payload) {
    const res = await api.post(
      `/requests/${encodePathId(requestId)}/assignments/reassign`,
      payload,
    );
    return unwrapField(res, 'assignment');
  },

  async listAssignmentHistory(requestId, options = {}) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}/assignments`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'assignments');
  },

  async listMyAssignments(options = {}) {
    const res = await api.get(
      '/assignments/my',
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'assignments');
  },

  async acceptAssignment(assignmentId) {
    const res = await api.patch(
      `/assignments/${encodePathId(assignmentId)}/accept`,
    );
    return unwrapField(res, 'assignment');
  },

  /** @param {DeclineAssignmentPayload} payload */
  async declineAssignment(assignmentId, payload) {
    const res = await api.patch(
      `/assignments/${encodePathId(assignmentId)}/decline`,
      payload,
    );
    return unwrapField(res, 'assignment');
  },

  async cancelRequest(requestId, reason) {
    const res = await api.post(`/requests/${encodePathId(requestId)}/cancel`, { reason });
    return unwrapField(res, 'request');
  },

  async getRequestHistory(requestId, options = {}) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}/work-history`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'timeline');
  },

  async createWorkUpdate(requestId, payload) {
    const res = await api.post(
      `/requests/${encodePathId(requestId)}/work-updates`,
      payload,
    );
    return unwrapField(res, 'workUpdate');
  },

  async listWorkUpdates(requestId, params = {}, options = {}) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}/work-updates`,
      withRequestConfig(params, options.signal),
    );
    return unwrapData(res);
  },

  async createClarification(requestId, payload) {
    const res = await api.post(
      `/requests/${encodePathId(requestId)}/clarifications`,
      payload,
    );
    return unwrapField(res, 'clarification');
  },

  async listClarifications(requestId, options = {}) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}/clarifications`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'clarifications');
  },

  async respondToClarification(clarificationId, response) {
    const res = await api.post(
      `/clarifications/${encodePathId(clarificationId)}/respond`,
      { response },
    );
    return unwrapField(res, 'clarification');
  },

  async submitResolution(requestId, payload) {
    const res = await api.post(
      `/requests/${encodePathId(requestId)}/resolutions`,
      payload,
    );
    return unwrapField(res, 'resolution');
  },

  async listResolutions(requestId, options = {}) {
    const res = await api.get(
      `/requests/${encodePathId(requestId)}/resolutions`,
      withRequestConfig(undefined, options.signal),
    );
    return unwrapList(res, 'resolutions');
  },

  async approveResolution(resolutionId) {
    const res = await api.post(`/resolutions/${encodePathId(resolutionId)}/approve`);
    return unwrapField(res, 'resolution');
  },

  async rejectResolution(resolutionId, reason) {
    const res = await api.post(`/resolutions/${encodePathId(resolutionId)}/reject`, {
      reason,
    });
    return unwrapField(res, 'resolution');
  },

  async closeRequest(requestId, payload = {}) {
    const res = await api.post(`/requests/${encodePathId(requestId)}/close`, payload);
    return unwrapField(res, 'request');
  },

  async reopenRequest(requestId, reason) {
    const res = await api.post(`/requests/${encodePathId(requestId)}/reopen`, { reason });
    return unwrapField(res, 'request');
  },
};