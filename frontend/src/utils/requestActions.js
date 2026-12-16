/** Requester-side cancellable states, mirroring the backend lifecycle. */
export const CANCELLABLE_REQUEST_STATUSES = Object.freeze([
  'SUBMITTED',
  'UNDER_REVIEW',
  'AWAITING_INFORMATION',
]);

export function canCancelRequest(status) {
  return CANCELLABLE_REQUEST_STATUSES.includes(status);
}
