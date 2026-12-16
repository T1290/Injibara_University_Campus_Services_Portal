import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildClarificationResponsePayload,
  canRespondToClarification,
  validateClarificationResponse,
} from '../src/utils/clarificationActions.js';

const openClarification = { id: 'c1', status: 'OPEN' };

describe('clarification response visibility', () => {
  it('allows a response only for an open clarification on an awaiting-information request', () => {
    assert.equal(canRespondToClarification(openClarification, 'AWAITING_INFORMATION'), true);
    assert.equal(canRespondToClarification({ ...openClarification, status: 'ANSWERED' }, 'AWAITING_INFORMATION'), false);
    assert.equal(canRespondToClarification(openClarification, 'IN_PROGRESS'), false);
    assert.equal(canRespondToClarification(openClarification, 'CANCELLED'), false);
    assert.equal(canRespondToClarification(null, 'AWAITING_INFORMATION'), false);
  });
});

describe('clarification response validation', () => {
  it('requires a non-empty response within the backend limit', () => {
    assert.equal(validateClarificationResponse('  '), 'Enter your response.');
    assert.equal(validateClarificationResponse(''), 'Enter your response.');
    assert.equal(validateClarificationResponse('x'.repeat(4001)), 'Response cannot exceed 4000 characters.');
    assert.equal(validateClarificationResponse('Room 204'), null);
  });

  it('builds the exact backend payload with a trimmed response', () => {
    assert.deepEqual(buildClarificationResponsePayload('  Science Block A, Room 204  '), {
      response: 'Science Block A, Room 204',
    });
    assert.throws(() => buildClarificationResponsePayload('   '), /Enter your response/);
  });
});
