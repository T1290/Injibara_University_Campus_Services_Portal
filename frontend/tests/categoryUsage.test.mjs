import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatCategoryUsage } from '../src/utils/categoryUsage.js';

describe('category usage formatting', () => {
  it('renders real counts when provided', () => {
    assert.equal(formatCategoryUsage({ requests: 12, teams: 3 }), '12 requests - 3 teams');
    assert.equal(formatCategoryUsage({ requests: 0, teams: 0 }), '0 requests - 0 teams');
  });

  it('never fabricates counts when statistics are missing', () => {
    assert.equal(formatCategoryUsage(undefined), 'Usage unavailable');
    assert.equal(formatCategoryUsage(null), 'Usage unavailable');
    assert.equal(formatCategoryUsage({}), 'Usage unavailable');
    assert.equal(formatCategoryUsage({ requests: 5 }), 'Usage unavailable');
    assert.equal(formatCategoryUsage({ requests: '5', teams: 1 }), 'Usage unavailable');
  });
});
