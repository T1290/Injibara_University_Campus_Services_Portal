import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluatePassword, passwordsMatch } from '../src/utils/passwordStrength.js';

describe('password strength', () => {
  it('marks a short password as weak', () => {
    const result = evaluatePassword('abc1');
    assert.equal(result.allPassed, false);
    assert.equal(result.level, 'weak');
  });

  it('requires both a letter and a number', () => {
    assert.equal(evaluatePassword('onlyletters').allPassed, false);
    assert.equal(evaluatePassword('12345678').allPassed, false);
  });

  it('rejects passwords longer than the backend limit', () => {
    const long = `${'a'.repeat(72)}1`;
    const result = evaluatePassword(long);
    assert.equal(result.rules.find((rule) => rule.id === 'max').passed, false);
    assert.equal(result.allPassed, false);
  });

  it('rates a policy-compliant password at least medium', () => {
    const result = evaluatePassword('CampusServe123');
    assert.equal(result.allPassed, true);
    assert.notEqual(result.level, 'weak');
  });

  it('rates a long mixed password as strong', () => {
    assert.equal(evaluatePassword('CampusServe123!Secure').level, 'strong');
  });

  it('compares password confirmation', () => {
    assert.equal(passwordsMatch('Secret123', 'Secret123'), true);
    assert.equal(passwordsMatch('Secret123', 'Secret124'), false);
    assert.equal(passwordsMatch('Secret123', ''), false);
  });
});
