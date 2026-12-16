/**
 * Normalises the administrative notices list response.
 *
 * The backend returns the standard paginated envelope:
 *   { items: Notice[], pagination: { page, pageSize, total, totalPages } }
 *
 * A plain array is also accepted so older callers keep working.
 */
export function parseNoticeListPayload(payload) {
  if (Array.isArray(payload)) {
    return { items: payload, pagination: null };
  }

  const items = Array.isArray(payload?.items) ? payload.items : [];
  const pagination =
    payload?.pagination && typeof payload.pagination === 'object'
      ? payload.pagination
      : null;

  return { items, pagination };
}
