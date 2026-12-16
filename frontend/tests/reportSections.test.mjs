import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canAccessReports,
  normalizeAssignmentReport,
  normalizeResolutionPerformance,
  normalizeServicePerformance,
  normalizeTechnicianPerformance,
} from '../src/utils/reportHelpers.js';

describe('report role access', () => {
  it('allows only the four authorised report roles', () => {
    for (const role of ['COORDINATOR', 'SUPERVISOR', 'MANAGEMENT', 'SYSTEM_ADMIN']) {
      assert.equal(canAccessReports([{ code: role }]), true, role);
    }
    for (const role of ['STUDENT', 'INSTRUCTOR', 'ADMIN_STAFF', 'TECHNICIAN']) {
      assert.equal(canAccessReports([{ code: role }]), false, role);
    }
    assert.equal(canAccessReports([]), false);
  });
});

describe('assignment report normalization', () => {
  it('normalizes a complete payload', () => {
    const result = normalizeAssignmentReport({
      assignmentsByStatus: { ACTIVE: 2 },
      activeAssignments: 2,
      unassignedActiveRequests: 1,
      averageAcceptanceHours: 1.5,
      technicianWorkload: [{ technicianId: 't1', activeAssignments: 2 }],
    });
    assert.equal(result.activeAssignments, 2);
    assert.equal(result.averageAcceptanceHours, 1.5);
    assert.equal(result.technicianWorkload.length, 1);
  });

  it('handles empty and malformed payloads', () => {
    assert.deepEqual(normalizeAssignmentReport(null), {
      assignmentsByStatus: {},
      activeAssignments: 0,
      unassignedActiveRequests: 0,
      averageAcceptanceHours: null,
      technicianWorkload: [],
    });
    assert.deepEqual(normalizeAssignmentReport({ technicianWorkload: 'bad' }).technicianWorkload, []);
  });
});

describe('technician performance normalization', () => {
  it('keeps the backend note and list, rejecting malformed data', () => {
    const result = normalizeTechnicianPerformance({
      note: 'Workload statistics only.',
      technicians: [{ technicianId: 't1', assigned: 2 }],
    });
    assert.match(result.note, /workload/i);
    assert.equal(result.technicians.length, 1);
    assert.deepEqual(normalizeTechnicianPerformance({ technicians: null }), {
      note: '',
      technicians: [],
    });
  });
});

describe('resolution performance normalization', () => {
  it('normalizes metrics and defaults missing values', () => {
    assert.deepEqual(
      normalizeResolutionPerformance({
        resolutionsByStatus: { APPROVED: 1 },
        totalSubmitted: 3,
        averageReviewHours: 2.5,
        rejectedResolutions: 1,
      }),
      {
        resolutionsByStatus: { APPROVED: 1 },
        totalSubmitted: 3,
        averageReviewHours: 2.5,
        rejectedResolutions: 1,
      },
    );
    assert.deepEqual(normalizeResolutionPerformance(undefined), {
      resolutionsByStatus: {},
      totalSubmitted: 0,
      averageReviewHours: null,
      rejectedResolutions: 0,
    });
  });
});

describe('service performance normalization', () => {
  it('normalizes category, team and average-hour lists', () => {
    const result = normalizeServicePerformance({
      byCategory: [{ id: 'c1', name: 'Water', total: 2 }],
      byTeam: [{ id: 't1', name: 'Water Team', active: 1 }],
      averageResolutionHoursByTeam: [{ teamId: 't1', name: 'Water Team', averageHours: 3 }],
    });
    assert.equal(result.byCategory.length, 1);
    assert.equal(result.byTeam.length, 1);
    assert.equal(result.averageResolutionHoursByTeam[0].averageHours, 3);
  });

  it('handles empty and malformed payloads', () => {
    assert.deepEqual(normalizeServicePerformance(null), {
      byCategory: [],
      byTeam: [],
      averageResolutionHoursByTeam: [],
    });
    assert.deepEqual(normalizeServicePerformance({ byCategory: 'bad' }).byCategory, []);
  });
});
