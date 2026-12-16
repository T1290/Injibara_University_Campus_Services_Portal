/** Resolution, review, closure and reopening rules mirroring backend permissions. */
export const RESOLUTION_REVIEW_ROLE_CODES = Object.freeze(['COORDINATOR', 'SUPERVISOR']);
export const WORKING_REQUEST_STATUSES = Object.freeze(['IN_PROGRESS', 'ESCALATED']);
export const REOPENABLE_REQUEST_STATUSES = Object.freeze(['CLOSED', 'RESOLVED', 'REJECTED']);

export function canSubmitResolution(assignment) {
  return Boolean(
    assignment &&
      assignment.status === 'ACTIVE' &&
      assignment.acceptedAt &&
      WORKING_REQUEST_STATUSES.includes(assignment.request?.status),
  );
}

export function canReviewResolutions(user) {
  const roles = (user?.roles ?? []).map((entry) => (typeof entry === 'string' ? entry : entry?.code));
  return roles.some((role) => RESOLUTION_REVIEW_ROLE_CODES.includes(role));
}

export function canReviewResolution(resolution) {
  return resolution?.status === 'SUBMITTED';
}

export function hasApprovedResolution(resolutions) {
  return (resolutions ?? []).some((entry) => entry.status === 'APPROVED');
}

export function canCloseRequest(requestStatus, approvedResolution) {
  return requestStatus === 'RESOLVED' && Boolean(approvedResolution);
}

export function canReopenRequest(requestStatus) {
  return REOPENABLE_REQUEST_STATUSES.includes(requestStatus);
}

export function buildResolutionPayload(values) {
  const problemIdentified = (values.problemIdentified ?? '').trim();
  const workCompleted = (values.workCompleted ?? '').trim();
  const outcome = (values.outcome ?? '').trim();
  const notes = (values.notes ?? '').trim();

  if (problemIdentified.length < 5) throw new Error('Describe the problem identified (at least 5 characters).');
  if (workCompleted.length < 5) throw new Error('Describe the work completed (at least 5 characters).');
  if (outcome.length < 5) throw new Error('Describe the final outcome (at least 5 characters).');

  return {
    problemIdentified,
    workCompleted,
    outcome,
    ...(notes ? { notes } : {}),
  };
}

export function buildRejectionPayload(reason) {
  const trimmed = (reason ?? '').trim();
  if (trimmed.length < 5) throw new Error('Give a rejection reason of at least 5 characters.');
  return { reason: trimmed };
}

export function buildReopenPayload(reason) {
  const trimmed = (reason ?? '').trim();
  if (trimmed.length < 5) throw new Error('Give a reopening reason of at least 5 characters.');
  return { reason: trimmed };
}

export function buildClosurePayload(closureNote) {
  const trimmed = (closureNote ?? '').trim();
  return trimmed ? { closureNote: trimmed } : {};
}
