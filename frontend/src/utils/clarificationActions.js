/** Requester-side clarification rules mirroring the backend workflow. */
export const CLARIFICATION_RESPONSE_MAX_LENGTH = 4000;

export function canRespondToClarification(clarification, requestStatus) {
  return Boolean(
    clarification &&
      clarification.status === 'OPEN' &&
      requestStatus === 'AWAITING_INFORMATION',
  );
}

export function validateClarificationResponse(value) {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return 'Enter your response.';
  if (trimmed.length > CLARIFICATION_RESPONSE_MAX_LENGTH) {
    return `Response cannot exceed ${CLARIFICATION_RESPONSE_MAX_LENGTH} characters.`;
  }
  return null;
}

export function buildClarificationResponsePayload(value) {
  const error = validateClarificationResponse(value);
  if (error) throw new Error(error);
  return { response: value.trim() };
}
