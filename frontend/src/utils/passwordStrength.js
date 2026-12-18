/**
 * Client-side mirror of the backend password policy (8-72 characters, at
 * least one letter and one number). The strength level is advisory only.
 */
export const PASSWORD_RULES = Object.freeze([
  { id: 'length', label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { id: 'max', label: 'At most 72 characters', test: (value) => value.length <= 72 },
  { id: 'letter', label: 'Contains a letter', test: (value) => /[A-Za-z]/.test(value) },
  { id: 'number', label: 'Contains a number', test: (value) => /[0-9]/.test(value) },
]);

export function evaluatePassword(password, options = {}) {
  const minLength = Number(options.minLength) > 0 ? Number(options.minLength) : 8;
  const value = String(password ?? '');
  const rules = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label:
      rule.id === 'length' ? `At least ${minLength} characters` : rule.label,
    passed: rule.id === 'length' ? value.length >= minLength : rule.test(value),
  }));
  const allPassed = rules.every((rule) => rule.passed);

  const extras = [
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /[^A-Za-z0-9]/.test(value),
    value.length >= 12,
  ].filter(Boolean).length;

  const level = !allPassed ? 'weak' : extras >= 2 ? 'strong' : 'medium';

  return { rules, allPassed, level };
}

export function passwordsMatch(password, confirmation) {
  return Boolean(confirmation) && password === confirmation;
}
