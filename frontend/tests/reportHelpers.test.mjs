import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildReportParams,
  formatCount,
  formatHours,
  formatPercent,
  maxTrendValue,
  normalizeOverview,
} from '../src/utils/reportHelpers.js';

describe('report parameter construction', () => {
  it('keeps only supported, non-empty filters', () => {
    assert.deepEqual(
      buildReportParams({
        from: '2026-01-01',
        to: '2026-01-31',
        status: 'IN_PROGRESS',
        categoryId: '',
        priority: null,
        unsupported: 'ignored',
      }),
      { from: '2026-01-01', to: '2026-01-31', status: 'IN_PROGRESS' },
    );
  });

  it('rejects an inverted date range', () => {
    assert.throws(
      () => buildReportParams({ from: '2026-02-01', to: '2026-01-01' }),
      /start date must be before/,
    );
  });

  it('accepts an equal or empty range', () => {
    assert.deepEqual(buildReportParams({ from: '2026-01-01', to: '2026-01-01' }), {
      from: '2026-01-01',
      to: '2026-01-01',
    });
    assert.deepEqual(buildReportParams({ from: '', to: '' }), {});
  });
});

describe('report response normalization', () => {
  it('normalizes a complete payload', () => {
    const result = normalizeOverview({
      summary: { totalRequests: 4 },
      distributions: { byStatus: [{ status: 'CLOSED', count: 2 }], byCategory: [{ name: 'Water', count: 1 }] },
      trends: [{ month: '2026-01', label: 'Jan', submitted: 2, resolved: 1 }],
    });
    assert.equal(result.summary.totalRequests, 4);
    assert.equal(result.distributions.byStatus.length, 1);
    assert.equal(result.distributions.byPriority.length, 0);
    assert.equal(result.trends.length, 1);
  });

  it('handles empty and malformed payloads', () => {
    const result = normalizeOverview(null);
    assert.deepEqual(result.summary, {});
    assert.deepEqual(result.distributions.byCategory, []);
    assert.deepEqual(result.trends, []);
    assert.deepEqual(normalizeOverview({ distributions: { byStatus: 'bad' } }).distributions.byStatus, []);
  });
});

describe('report value formatting', () => {
  it('formats percentages, hours and counts safely', () => {
    assert.equal(formatPercent(33.3), '33.3%');
    assert.equal(formatPercent(null), 'N/A');
    assert.equal(formatHours(3), '3 h');
    assert.equal(formatHours(undefined), 'N/A');
    assert.equal(formatCount(0), '0');
    assert.equal(formatCount(12), '12');
    assert.equal(formatCount(undefined), '0');
  });

  it('computes a safe trend maximum', () => {
    assert.equal(maxTrendValue([]), 1);
    assert.equal(maxTrendValue([{ submitted: 3, resolved: 7 }]), 7);
  });
});
