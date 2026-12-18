import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatDisplayName } from '../src/utils/format.js';

describe('formatDisplayName', () => {
  it('capitalizes only the first character', () => {
    assert.equal(formatDisplayName('tut machar'), 'Tut machar');
    assert.equal(formatDisplayName('software engineer'), 'Software engineer');
  });

  it('preserves the remaining characters exactly', () => {
    assert.equal(formatDisplayName('cyberTut'), 'CyberTut');
    assert.equal(formatDisplayName('TUT MACHAR'), 'TUT MACHAR');
    assert.equal(formatDisplayName('john'), 'John');
  });

  it('keeps an already capitalized name unchanged', () => {
    assert.equal(formatDisplayName('Dawit Terefe'), 'Dawit Terefe');
  });

  it('handles empty and missing values safely', () => {
    assert.equal(formatDisplayName(''), '');
    assert.equal(formatDisplayName(null), '');
    assert.equal(formatDisplayName(undefined), '');
    assert.equal(formatDisplayName(42), '');
    assert.equal(formatDisplayName({}), '');
  });

  it('does not capitalize every word', () => {
    assert.equal(formatDisplayName('mary jane watson'), 'Mary jane watson');
  });
});
