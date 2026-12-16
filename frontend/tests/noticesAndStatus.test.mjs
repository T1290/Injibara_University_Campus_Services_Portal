import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseNoticeListPayload } from '../src/utils/notices.js';
import {
  ACTIVE_STATUSES,
  STATUS_LABELS,
  STATUS_ORDER,
  STATUS_TONES,
} from '../src/utils/constants.js';

describe('admin notices response parsing', () => {
  it('consumes the backend paginated envelope', () => {
    const payload = {
      items: [{ id: 'n1', title: 'Maintenance' }],
      pagination: { page: 2, pageSize: 20, total: 21, totalPages: 2 },
    };

    const result = parseNoticeListPayload(payload);

    assert.equal(result.items.length, 1);
    assert.deepEqual(result.pagination, payload.pagination);
  });

  it('preserves pagination metadata', () => {
    const result = parseNoticeListPayload({
      items: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    });
    assert.equal(result.pagination.totalPages, 0);
    assert.equal(result.pagination.pageSize, 20);
  });

  it('handles empty and malformed payloads safely', () => {
    assert.deepEqual(parseNoticeListPayload({ items: [], pagination: null }), {
      items: [],
      pagination: null,
    });
    assert.deepEqual(parseNoticeListPayload(null), { items: [], pagination: null });
    assert.deepEqual(parseNoticeListPayload({}), { items: [], pagination: null });
    assert.deepEqual(parseNoticeListPayload({ items: 'bad' }), {
      items: [],
      pagination: null,
    });
  });

  it('stays compatible with a legacy array response', () => {
    const list = [{ id: 'n1' }];
    assert.deepEqual(parseNoticeListPayload(list), { items: list, pagination: null });
  });
});

describe('CANCELLED request status', () => {
  it('has a readable label and an existing design-system tone', () => {
    assert.equal(STATUS_LABELS.CANCELLED, 'Cancelled');
    assert.equal(STATUS_TONES.CANCELLED, 'slate');
  });

  it('is included in the status order but not in active statuses', () => {
    assert.equal(STATUS_ORDER.includes('CANCELLED'), true);
    assert.equal(ACTIVE_STATUSES.includes('CANCELLED'), false);
  });

  it('keeps all other backend statuses mapped', () => {
    const backendStatuses = [
      'SUBMITTED',
      'UNDER_REVIEW',
      'AWAITING_INFORMATION',
      'ASSIGNED',
      'IN_PROGRESS',
      'ESCALATED',
      'RESOLVED',
      'CLOSED',
      'REOPENED',
      'REJECTED',
      'CANCELLED',
    ];

    for (const status of backendStatuses) {
      assert.ok(STATUS_LABELS[status], `missing label for ${status}`);
      assert.ok(STATUS_TONES[status], `missing tone for ${status}`);
      assert.ok(STATUS_ORDER.includes(status), `missing order entry for ${status}`);
    }

    assert.equal(new Set(STATUS_ORDER).size, STATUS_ORDER.length);
  });
});

import {
  CANCELLABLE_REQUEST_STATUSES,
  canCancelRequest,
} from '../src/utils/requestActions.js';

describe('requester cancellation eligibility', () => {
  it('allows only pre-assignment statuses', () => {
    for (const status of ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION']) {
      assert.equal(canCancelRequest(status), true, `${status} should be cancellable`);
    }
    for (const status of [
      'ASSIGNED',
      'IN_PROGRESS',
      'ESCALATED',
      'RESOLVED',
      'CLOSED',
      'REOPENED',
      'REJECTED',
      'CANCELLED',
    ]) {
      assert.equal(canCancelRequest(status), false, `${status} should not be cancellable`);
    }
  });

  it('mirrors the approved backend cancellation states', () => {
    assert.deepEqual([...CANCELLABLE_REQUEST_STATUSES], [
      'SUBMITTED',
      'UNDER_REVIEW',
      'AWAITING_INFORMATION',
    ]);
  });
});
