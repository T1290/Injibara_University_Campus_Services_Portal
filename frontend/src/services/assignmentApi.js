import { api } from './api';

/**
 * @typedef {{ serviceTeamId: string, assignedToUserId: string, assignmentNote?: string | null }} AssignmentPayload
 * @typedef {AssignmentPayload & { reason: string }} ReassignmentPayload
 * @typedef {{ reason: string }} DeclineAssignmentPayload
 * @typedef {{ title: string, description: string, categoryId: string, locationText: string, campusLocationId?: string | null, priority?: 'LOW' | 'MEDIUM' | 'HIGH' }} ServiceRequestPayload
 */

const encodePathId = (id) => encodeURIComponent(id);

export const assignmentApi = {
    /** @param {ServiceRequestPayload} payload */
    async createRequest(payload) {
        const res = await api.post('/requests', payload);
        return res.data.data.request;
    },
    async uploadRequestAttachments(requestId, files) {
        const formData = new FormData();
        for (const file of files)
            formData.append('files', file);
        const res = await api.post(`/requests/${encodePathId(requestId)}/attachments`, formData);
        return res.data.data.attachments;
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
    async listRequests(params) {
        const res = await api.get('/requests', { params });
        return res.data.data;
    },
    async getRequestDetail(requestId) {
        const res = await api.get(`/requests/${encodePathId(requestId)}`);
        return res.data.data.request;
    },
    async listCategories() {
        const res = await api.get('/catalog/categories');
        return res.data.data.categories;
    },
    async listServices(categoryId) {
        const res = await api.get('/catalog/services', {
            params: categoryId ? { categoryId } : undefined,
        });
        return res.data.data.services;
    },
    async listLocations() {
        const res = await api.get('/catalog/locations');
        return res.data.data.locations;
    },
    async listTeams() {
        const res = await api.get('/catalog/teams');
        return res.data.data.teams;
    },
    async listTeamTechnicians(teamId) {
        const res = await api.get(`/catalog/teams/${encodePathId(teamId)}/technicians`);
        return res.data.data.technicians;
    },
    /** @param {AssignmentPayload} payload */
    async assignRequest(requestId, payload) {
        const res = await api.post(
            `/requests/${encodePathId(requestId)}/assignments`,
            payload,
        );
        return res.data.data.assignment;
    },
    /** @param {ReassignmentPayload} payload */
    async reassignRequest(requestId, payload) {
        const res = await api.post(
            `/requests/${encodePathId(requestId)}/assignments/reassign`,
            payload,
        );
        return res.data.data.assignment;
    },
    async listAssignmentHistory(requestId) {
        const res = await api.get(
            `/requests/${encodePathId(requestId)}/assignments`,
        );
        return res.data.data.assignments;
    },
    async listMyAssignments() {
        const res = await api.get('/assignments/my');
        return res.data.data.assignments;
    },
    async acceptAssignment(assignmentId) {
        const res = await api.patch(
            `/assignments/${encodePathId(assignmentId)}/accept`,
        );
        return res.data.data.assignment;
    },
    /** @param {DeclineAssignmentPayload} payload */
    async declineAssignment(assignmentId, payload) {
        const res = await api.patch(
            `/assignments/${encodePathId(assignmentId)}/decline`,
            payload,
        );
        return res.data.data.assignment;
    },
    async cancelRequest(requestId, reason) {
        const res = await api.post(`/requests/${encodePathId(requestId)}/cancel`, { reason });
        return res.data.data.request;
    },
    async getRequestHistory(requestId) {
        const res = await api.get(`/requests/${encodePathId(requestId)}/work-history`);
        return res.data.data.timeline;
    },
    async createWorkUpdate(requestId, payload) {
        const res = await api.post(`/requests/${encodePathId(requestId)}/work-updates`, payload);
        return res.data.data.workUpdate;
    },
    async listWorkUpdates(requestId, params = {}) {
        const res = await api.get(`/requests/${encodePathId(requestId)}/work-updates`, { params });
        return res.data.data;
    },
    async createClarification(requestId, payload) {
        const res = await api.post(`/requests/${encodePathId(requestId)}/clarifications`, payload);
        return res.data.data.clarification;
    },
    async listClarifications(requestId) {
        const res = await api.get(`/requests/${encodePathId(requestId)}/clarifications`);
        return res.data.data.clarifications;
    },
    async respondToClarification(clarificationId, response) {
        const res = await api.post(`/clarifications/${encodePathId(clarificationId)}/respond`, { response });
        return res.data.data.clarification;
    },
    async submitResolution(requestId, payload) {
        const res = await api.post(`/requests/${encodePathId(requestId)}/resolutions`, payload);
        return res.data.data.resolution;
    },
    async listResolutions(requestId) {
        const res = await api.get(`/requests/${encodePathId(requestId)}/resolutions`);
        return res.data.data.resolutions;
    },
    async approveResolution(resolutionId) {
        const res = await api.post(`/resolutions/${encodePathId(resolutionId)}/approve`);
        return res.data.data.resolution;
    },
    async rejectResolution(resolutionId, reason) {
        const res = await api.post(`/resolutions/${encodePathId(resolutionId)}/reject`, { reason });
        return res.data.data.resolution;
    },
    async closeRequest(requestId, payload = {}) {
        const res = await api.post(`/requests/${encodePathId(requestId)}/close`, payload);
        return res.data.data.request;
    },
    async reopenRequest(requestId, reason) {
        const res = await api.post(`/requests/${encodePathId(requestId)}/reopen`, { reason });
        return res.data.data.request;
    },
};
