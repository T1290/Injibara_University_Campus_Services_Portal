import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ENTITY_STATUS_LABELS,
  ENTITY_STATUS_TONES,
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STATUS_LABELS,
  STATUS_ORDER,
  STATUS_TONES,
  displayStatusLabel,
  displayStatusTone,
} from '../src/utils/constants.js';

const ENTITY_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'SUSPENDED',
  'PUBLISHED',
  'DRAFT',
  'COMPLETED',
  'EXPIRED',
];

describe('entity status metadata', () => {
  it('defines all seven entity statuses with labels and tones', () => {
    for (const status of ENTITY_STATUSES) {
      assert.ok(ENTITY_STATUS_LABELS[status], `missing label for ${status}`);
      assert.ok(ENTITY_STATUS_TONES[status], `missing tone for ${status}`);
    }
    assert.deepEqual(Object.keys(ENTITY_STATUS_LABELS).sort(), [...ENTITY_STATUSES].sort());
    assert.deepEqual(Object.keys(ENTITY_STATUS_TONES).sort(), [...ENTITY_STATUSES].sort());
  });

  it('uses the expected readable labels', () => {
    assert.deepEqual({ ...ENTITY_STATUS_LABELS }, {
      ACTIVE: 'Active',
      INACTIVE: 'Inactive',
      SUSPENDED: 'Suspended',
      PUBLISHED: 'Published',
      DRAFT: 'Draft',
      COMPLETED: 'Completed',
      EXPIRED: 'Expired',
    });
  });

  it('uses the expected design-system tones', () => {
    assert.deepEqual({ ...ENTITY_STATUS_TONES }, {
      ACTIVE: 'green',
      INACTIVE: 'slate',
      SUSPENDED: 'red',
      PUBLISHED: 'green',
      DRAFT: 'slate',
      COMPLETED: 'green',
      EXPIRED: 'amber',
    });
  });

  it('keeps entity states out of the request-status catalogue', () => {
    for (const status of ENTITY_STATUSES) {
      assert.equal(STATUS_LABELS[status], undefined, `${status} should not be a request status`);
      assert.equal(STATUS_ORDER.includes(status), false, `${status} should not be in STATUS_ORDER`);
    }
  });
});

describe('request status metadata', () => {
  it('keeps the request status labels unchanged', () => {
    assert.deepEqual({ ...STATUS_LABELS }, {
      SUBMITTED: 'Submitted',
      UNDER_REVIEW: 'Under Review',
      AWAITING_INFORMATION: 'Awaiting Information',
      ASSIGNED: 'Assigned',
      IN_PROGRESS: 'In Progress',
      ESCALATED: 'Escalated',
      RESOLVED: 'Resolved',
      CLOSED: 'Closed',
      REOPENED: 'Reopened',
      REJECTED: 'Rejected',
      CANCELLED: 'Cancelled',
    });
  });

  it('keeps the request status tones unchanged', () => {
    assert.deepEqual({ ...STATUS_TONES }, {
      SUBMITTED: 'sky',
      UNDER_REVIEW: 'amber',
      AWAITING_INFORMATION: 'orange',
      ASSIGNED: 'indigo',
      IN_PROGRESS: 'blue',
      ESCALATED: 'red',
      RESOLVED: 'emerald',
      CLOSED: 'slate',
      REOPENED: 'violet',
      REJECTED: 'rose',
      CANCELLED: 'slate',
    });
  });

  it('resolves request statuses through the display helpers', () => {
    assert.equal(displayStatusLabel('IN_PROGRESS'), 'In Progress');
    assert.equal(displayStatusTone('IN_PROGRESS'), 'blue');
    assert.equal(displayStatusLabel('CANCELLED'), 'Cancelled');
    assert.equal(displayStatusTone('CANCELLED'), 'slate');
  });
});

describe('priority lookup', () => {
  it('supports lowercase priority values', () => {
    for (const priority of ['low', 'medium', 'high']) {
      assert.equal(displayStatusLabel(priority), PRIORITY_LABELS[priority]);
      assert.equal(displayStatusTone(priority), PRIORITY_TONES[priority]);
    }
  });

  it('supports uppercase priority values', () => {
    assert.equal(displayStatusLabel('LOW'), 'Low');
    assert.equal(displayStatusLabel('MEDIUM'), 'Medium');
    assert.equal(displayStatusLabel('HIGH'), 'High');
    assert.equal(displayStatusTone('LOW'), 'slate');
    assert.equal(displayStatusTone('MEDIUM'), 'amber');
    assert.equal(displayStatusTone('HIGH'), 'red');
  });
});

describe('unknown and missing values', () => {
  it('returns a readable label and neutral tone for unknown values', () => {
    assert.equal(displayStatusLabel('MYSTERY_STATE'), 'Mystery State');
    assert.equal(displayStatusTone('MYSTERY_STATE'), 'slate');
    assert.equal(displayStatusLabel('PENDING_REVIEW'), 'Pending Review');
    assert.equal(displayStatusTone('PENDING_REVIEW'), 'slate');
  });

  it('safely handles undefined, null and empty values', () => {
    for (const value of [undefined, null, '']) {
      assert.equal(displayStatusLabel(value), 'Unknown');
      assert.equal(displayStatusTone(value), 'slate');
    }
  });
});
