import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildClosurePayload,
  buildRejectionPayload,
  buildReopenPayload,
  buildResolutionPayload,
  canCloseRequest,
  canReopenRequest,
  canReviewResolutions,
  canReviewResolution,
  canSubmitResolution,
  hasApprovedResolution,
} from '../src/utils/resolutionActions.js';

const accepted = {
  status: 'ACTIVE',
  acceptedAt: new Date('2026-01-01'),
  request: { status: 'IN_PROGRESS' },
};

describe('resolution action visibility', () => {
  it('allows submission only for an accepted active assignment on working requests', () => {
    assert.equal(canSubmitResolution(accepted), true);
    assert.equal(canSubmitResolution({ ...accepted, request: { status: 'ESCALATED' } }), true);
    assert.equal(canSubmitResolution({ ...accepted, acceptedAt: null }), false);
    assert.equal(canSubmitResolution({ ...accepted, status: 'CANCELLED' }), false);
    assert.equal(canSubmitResolution({ ...accepted, request: { status: 'RESOLVED' } }), false);
  });

  it('exposes review only to coordinator and supervisor roles', () => {
    assert.equal(canReviewResolutions({ roles: [{ code: 'COORDINATOR' }] }), true);
    assert.equal(canReviewResolutions({ roles: ['SUPERVISOR'] }), true);
    for (const role of ['STUDENT', 'INSTRUCTOR', 'ADMIN_STAFF', 'TECHNICIAN', 'MANAGEMENT', 'SYSTEM_ADMIN']) {
      assert.equal(canReviewResolutions({ roles: [{ code: role }] }), false, role);
    }
  });

  it('allows review only of submitted resolutions', () => {
    assert.equal(canReviewResolution({ status: 'SUBMITTED' }), true);
    assert.equal(canReviewResolution({ status: 'APPROVED' }), false);
    assert.equal(canReviewResolution({ status: 'REJECTED' }), false);
    assert.equal(canReviewResolution(null), false);
  });

  it('gates closure and reopening on lifecycle state', () => {
    assert.equal(canCloseRequest('RESOLVED', true), true);
    assert.equal(canCloseRequest('RESOLVED', false), false);
    assert.equal(canCloseRequest('IN_PROGRESS', true), false);
    assert.equal(canReopenRequest('CLOSED'), true);
    assert.equal(canReopenRequest('RESOLVED'), true);
    assert.equal(canReopenRequest('REJECTED'), true);
    assert.equal(canReopenRequest('CANCELLED'), false);
    assert.equal(canReopenRequest('IN_PROGRESS'), false);
  });

  it('detects an approved resolution', () => {
    assert.equal(hasApprovedResolution([{ status: 'REJECTED' }, { status: 'APPROVED' }]), true);
    assert.equal(hasApprovedResolution([{ status: 'SUBMITTED' }]), false);
    assert.equal(hasApprovedResolution([]), false);
  });
});

describe('resolution payload builders', () => {
  it('builds a trimmed resolution payload and drops empty notes', () => {
    assert.deepEqual(
      buildResolutionPayload({
        problemIdentified: '  Broken pipe  ',
        workCompleted: '  Replaced section  ',
        outcome: '  No further leak  ',
        notes: '   ',
      }),
      {
        problemIdentified: 'Broken pipe',
        workCompleted: 'Replaced section',
        outcome: 'No further leak',
      },
    );
  });

  it('rejects incomplete resolution details', () => {
    assert.throws(() => buildResolutionPayload({ problemIdentified: 'no', workCompleted: 'done ok', outcome: 'fixed' }), /problem identified/);
    assert.throws(() => buildResolutionPayload({ problemIdentified: 'valid', workCompleted: 'no', outcome: 'fixed' }), /work completed/);
    assert.throws(() => buildResolutionPayload({ problemIdentified: 'valid', workCompleted: 'valid work', outcome: 'no' }), /final outcome/);
  });

  it('validates rejection, reopening and closure payloads', () => {
    assert.deepEqual(buildRejectionPayload('  Insufficient evidence  '), { reason: 'Insufficient evidence' });
    assert.throws(() => buildRejectionPayload('no'), /at least 5/);
    assert.deepEqual(buildReopenPayload('  Leak returned  '), { reason: 'Leak returned' });
    assert.throws(() => buildReopenPayload('no'), /at least 5/);
    assert.deepEqual(buildClosurePayload('  Verified on site  '), { closureNote: 'Verified on site' });
    assert.deepEqual(buildClosurePayload('   '), {});
  });
});
