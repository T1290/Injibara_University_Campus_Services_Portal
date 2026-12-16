/** Pure helpers for notifications and active announcements. */

export function normalizeNotificationList(payload) {
  return {
    items: Array.isArray(payload?.items) ? payload.items : [],
    pagination: payload?.pagination ?? null,
    unreadCount: normalizeUnreadCount(payload),
  };
}

export function normalizeUnreadCount(payload) {
  const raw = typeof payload === 'number' ? payload : payload?.unreadCount;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Drops unpublished or expired notices defensively (the backend already filters). */
export function normalizeActiveNotices(payload, now = new Date()) {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.notices)
      ? payload.notices
      : [];

  return list.filter((notice) => {
    if (!notice || !notice.id) return false;
    if (notice.isPublished === false) return false;
    if (!notice.expiresAt) return true;
    const expiry = new Date(notice.expiresAt);
    return Number.isNaN(expiry.getTime()) ? false : expiry > now;
  });
}

export function buildNotificationParams({ page = 1, pageSize = 20, unread } = {}) {
  const params = { page, pageSize };
  if (unread) params.unread = true;
  return params;
}
