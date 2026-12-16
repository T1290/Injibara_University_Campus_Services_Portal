/** Safe display for optional category usage counts from the admin API. */
export function formatCategoryUsage(counts) {
  if (!counts || typeof counts.requests !== 'number' || typeof counts.teams !== 'number') {
    return 'Usage unavailable';
  }
  return `${counts.requests} requests - ${counts.teams} teams`;
}
