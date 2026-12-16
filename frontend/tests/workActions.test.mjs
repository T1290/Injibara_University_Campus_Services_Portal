import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildClarificationPayload,
  buildWorkUpdatePayload,
  canRecordWork,
  canRequestClarification,
} from '../src/utils/workActions.js';

const acceptedActive = {
  status: 'ACTIVE',
  acceptedAt: new Date('2026-01-01T10:00:00Z'),
  request: { status: 'IN_PROGRESS' },
};

describe('technician work action visibility', () => {
  it('allows work only for an accepted active assignment on working requests', () => {
    assert.equal(canRecordWork(acceptedActive), true);
    assert.equal(canRecordWork({ ...acceptedActive, request: { status: 'ESCALATED' } }), true);
    assert.equal(canRecordWork({ ...acceptedActive, acceptedAt: null }), false);
    assert.equal(canRecordWork({ ...acceptedActive, status: 'CANCELLED' }), false);
    assert.equal(canRecordWork({ ...acceptedActive, request: { status: 'AWAITING_INFORMATION' } }), false);
    assert.equal(canRecordWork(null), false);
  });

  it('allows clarification only while in progress with no open clarification', () => {
    assert.equal(canRequestClarification(acceptedActive, false), true);
    assert.equal(canRequestClarification(acceptedActive, true), false);
    assert.equal(canRequestClarification({ ...acceptedActive, acceptedAt: null }, false), false);
    assert.equal(canRequestClarification({ ...acceptedActive, request: { status: 'ESCALATED' } }, false), false);
  });
});

describe('work update payload', () => {
  it('builds a minimal payload and trims the note', () => {
    assert.deepEqual(buildWorkUpdatePayload({ note: '  Inspected the pipe  ' }), {
      note: 'Inspected the pipe',
    });
  });

  it('includes supported optional fields', () => {
    assert.deepEqual(
      buildWorkUpdatePayload({
        note: 'Replaced the valve',
        progressStatus: 'ESCALATED',
        timeSpentMinutes: '45',
        isInternal: true,
        supportRequested: true,
      }),
      {
        note: 'Replaced the valve',
        progressStatus: 'ESCALATED',
        timeSpentMinutes: 45,
        isInternal: true,
        supportRequested: true,
      },
    );
  });

  it('rejects invalid notes, progress and time values', () => {
    assert.throws(() => buildWorkUpdatePayload({ note: 'ab' }), /at least 3/);
    assert.throws(() => buildWorkUpdatePayload({ note: 'x'.repeat(4001) }), /too long/);
    assert.throws(
      () => buildWorkUpdatePayload({ note: 'Valid note', progressStatus: 'RESOLVED' }),
      /Invalid progress/,
    );
    assert.throws(
      () => buildWorkUpdatePayload({ note: 'Valid note', timeSpentMinutes: '0' }),
      /between 1 and 1440/,
    );
    assert.throws(
      () => buildWorkUpdatePayload({ note: 'Valid note', timeSpentMinutes: '1441' }),
      /between 1 and 1440/,
    );
    assert.throws(
      () => buildWorkUpdatePayload({ note: 'Valid note', timeSpentMinutes: '1.5' }),
      /between 1 and 1440/,
    );
  });
});

describe('clarification payload', () => {
  it('trims and validates the question', () => {
    assert.deepEqual(buildClarificationPayload('  Which room is affected?  '), {
      question: 'Which room is affected?',
    });
    assert.throws(() => buildClarificationPayload('why'), /at least 5/);
    assert.throws(() => buildClarificationPayload('x'.repeat(2001)), /too long/);
  });
});
