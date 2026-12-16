/** Technician-side rules mirroring the backend work workflow. */
export const WORK_PROGRESS_OPTIONS = Object.freeze(['IN_PROGRESS', 'ESCALATED']);
export const WORKING_REQUEST_STATUSES = Object.freeze(['IN_PROGRESS', 'ESCALATED']);
export const MAX_TIME_SPENT_MINUTES = 1440;

export function canRecordWork(assignment) {
  return Boolean(
    assignment &&
      assignment.status === 'ACTIVE' &&
      assignment.acceptedAt &&
      WORKING_REQUEST_STATUSES.includes(assignment.request?.status),
  );
}

export function canRequestClarification(assignment, hasOpenClarification) {
  return Boolean(
    assignment &&
      assignment.status === 'ACTIVE' &&
      assignment.acceptedAt &&
      assignment.request?.status === 'IN_PROGRESS' &&
      !hasOpenClarification,
  );
}

export function buildWorkUpdatePayload(values) {
  const note = (values.note ?? '').trim();
  if (note.length < 3) throw new Error('Describe the work performed (at least 3 characters).');
  if (note.length > 4000) throw new Error('Work note is too long.');

  const payload = { note };

  if (values.progressStatus) {
    if (!WORK_PROGRESS_OPTIONS.includes(values.progressStatus)) {
      throw new Error('Invalid progress status.');
    }
    payload.progressStatus = values.progressStatus;
  }

  const rawTime = values.timeSpentMinutes;
  if (rawTime !== '' && rawTime !== undefined && rawTime !== null) {
    const minutes = Number(rawTime);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_TIME_SPENT_MINUTES) {
      throw new Error(`Time spent must be between 1 and ${MAX_TIME_SPENT_MINUTES} minutes.`);
    }
    payload.timeSpentMinutes = minutes;
  }

  if (values.isInternal) payload.isInternal = true;
  if (values.supportRequested) payload.supportRequested = true;
  if (values.escalationRequested) payload.escalationRequested = true;

  return payload;
}

export function buildClarificationPayload(question) {
  const trimmed = (question ?? '').trim();
  if (trimmed.length < 5) throw new Error('Describe the information needed (at least 5 characters).');
  if (trimmed.length > 2000) throw new Error('Clarification question is too long.');
  return { question: trimmed };
}
