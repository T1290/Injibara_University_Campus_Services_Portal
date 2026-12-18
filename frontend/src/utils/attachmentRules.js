import {
  ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_FILES,
} from './constants.js';
import { formatFileSize } from './format.js';

/**
 * Client-side mirror of the server upload rules. Returns an error message or
 * an empty string when the selection is acceptable.
 *
 * @param {FileList | File[] | null | undefined} files
 * @returns {string}
 */
export function validateAttachmentFiles(files) {
  const list = Array.from(files ?? []);

  if (list.length > MAX_ATTACHMENT_FILES) {
    return `Attach at most ${MAX_ATTACHMENT_FILES} files.`;
  }

  const allowedTypes = new Set(
    (ATTACHMENT_TYPES ?? []).map((type) => String(type).toLowerCase()),
  );

  for (const file of list) {
    const mimeType = String(file?.type ?? '').toLowerCase();
    if (!allowedTypes.has(mimeType)) {
      return `"${file.name}" has an unsupported type. Allowed: JPG, PNG, PDF.`;
    }
    if ((file?.size ?? 0) > MAX_ATTACHMENT_BYTES) {
      return `"${file.name}" is larger than ${formatFileSize(MAX_ATTACHMENT_BYTES)}.`;
    }
  }

  return '';
}