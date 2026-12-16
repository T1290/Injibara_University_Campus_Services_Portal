import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildNotificationParams,
  normalizeActiveNotices,
  normalizeNotificationList,
  normalizeUnreadCount,
} from '../src/utils/notificationHelpers.js';

describe('notification normalization', () => {
  it('normalizes the backend list envelope', () => {
    const result = normalizeNotificationList({
      items: [{ id: 'n1', title: 'Assigned' }],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      unreadCount: 1,
    });
    assert.equal(result.items.length, 1);
    assert.equal(result.unreadCount, 1);
    assert.equal(result.pagination.total, 1);
  });

  it('handles empty and malformed list payloads', () => {
    assert.deepEqual(normalizeNotificationList(null), {
      items: [],
      pagination: null,
      unreadCount: 0,
    });
    assert.deepEqual(normalizeNotificationList({ items: 'bad', unreadCount: 'bad' }).items, []);
  });

  it('normalizes unread counts safely', () => {
    assert.equal(normalizeUnreadCount({ unreadCount: 5 }), 5);
    assert.equal(normalizeUnreadCount(3), 3);
    assert.equal(normalizeUnreadCount({ unreadCount: -2 }), 0);
    assert.equal(normalizeUnreadCount({ unreadCount: 'x' }), 0);
    assert.equal(normalizeUnreadCount(null), 0);
  });

  it('builds mark/list query parameters', () => {
    assert.deepEqual(buildNotificationParams(), { page: 1, pageSize: 20 });
    assert.deepEqual(buildNotificationParams({ page: 2, pageSize: 10, unread: true }), {
      page: 2,
      pageSize: 10,
      unread: true,
    });
    assert.deepEqual(buildNotificationParams({ unread: false }), { page: 1, pageSize: 20 });
  });
});

describe('active announcement normalization', () => {
  const now = new Date('2026-06-01T00:00:00Z');

  it('keeps active published notices and drops expired/unpublished ones', () => {
    const result = normalizeActiveNotices(
      [
        { id: 'a', title: 'Active', expiresAt: '2026-07-01T00:00:00Z' },
        { id: 'b', title: 'Expired', expiresAt: '2026-01-01T00:00:00Z' },
        { id: 'c', title: 'No expiry' },
        { id: 'd', title: 'Draft', isPublished: false },
        { id: 'e', title: 'Invalid expiry', expiresAt: 'not-a-date' },
        { title: 'Missing id' },
      ],
      now,
    );
    assert.deepEqual(result.map((notice) => notice.id), ['a', 'c']);
  });

  it('accepts an array or a notices envelope and handles malformed input', () => {
    assert.equal(normalizeActiveNotices([{ id: 'x' }], now).length, 1);
    assert.equal(normalizeActiveNotices({ notices: [{ id: 'y' }] }, now).length, 1);
    assert.deepEqual(normalizeActiveNotices(null, now), []);
    assert.deepEqual(normalizeActiveNotices({ notices: 'bad' }, now), []);
  });
});
