import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateAttachmentFiles } from '../src/utils/attachmentRules.js';
import { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENT_FILES } from '../src/utils/constants.js';

const file = (name, type, size = 1024) => ({ name, type, size });

describe('attachment rules', () => {
  it('accepts a valid selection', () => {
    assert.equal(
      validateAttachmentFiles([file('photo.jpg', 'image/jpeg'), file('report.pdf', 'application/pdf')]),
      '',
    );
  });

  it('accepts an empty selection', () => {
    assert.equal(validateAttachmentFiles([]), '');
  });

  it('rejects unsupported file types', () => {
    const message = validateAttachmentFiles([file('malware.exe', 'application/x-msdownload')]);
    assert.match(message, /unsupported type/);
    assert.match(message, /malware\.exe/);
  });

  it('rejects files above the size limit', () => {
    const message = validateAttachmentFiles([
      file('huge.pdf', 'application/pdf', MAX_ATTACHMENT_BYTES + 1),
    ]);
    assert.match(message, /larger than/);
    assert.match(message, /huge\.pdf/);
  });

  it('accepts a file exactly at the size limit', () => {
    assert.equal(
      validateAttachmentFiles([file('limit.pdf', 'application/pdf', MAX_ATTACHMENT_BYTES)]),
      '',
    );
  });

  it('rejects too many files', () => {
    const files = Array.from({ length: MAX_ATTACHMENT_FILES + 1 }, (_, index) =>
      file(`file-${index}.png`, 'image/png'),
    );
    assert.match(validateAttachmentFiles(files), /at most/);
  });
});
