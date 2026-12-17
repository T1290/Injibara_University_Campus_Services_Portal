import {
  ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_FILES,
} from './constants.js';
import { formatFileSize } from './format.js';

/**
 * Client-side mirror of the server upload rules. Returns an error message or
 * an empty string when the selection is acceptable.
 */
export function validateAttachmentFiles(files) {
  if (files.length > MAX_ATTACHMENT_FILES) {
    return `Attach at most ${MAX_ATTACHMENT_FILES} files.`;
  }
  for (const file of files) {
    if (!ATTACHMENT_TYPES.includes(file.type)) {
      return `"${file.name}" has an unsupported type. Allowed: JPG, PNG, PDF.`;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      return `"${file.name}" is larger than ${formatFileSize(MAX_ATTACHMENT_BYTES)}.`;
    }
  }
  return '';
}
