import { describe, expect, it } from "vitest";
import {
  buildStoredName,
  isAllowedUpload,
  resolveStoredPath,
  UPLOAD_DIR,
} from "../../src/middleware/upload";

describe("upload rules", () => {
  it("accepts only configured MIME types", () => {
    expect(isAllowedUpload("image/png")).toBe(true);
    expect(isAllowedUpload("application/pdf")).toBe(true);
    expect(isAllowedUpload("application/x-msdownload")).toBe(false);
    expect(isAllowedUpload("text/html")).toBe(false);
  });

  it("generates server-side names with the extension from the MIME type", () => {
    const name = buildStoredName("holiday-photo.JPG", "image/jpeg");
    expect(name).toMatch(/^[0-9a-f-]{36}\.jpg$/);
  });

  it("never trusts the client extension for the stored name", () => {
    const name = buildStoredName("payload.exe", "image/png");
    expect(name.endsWith(".png")).toBe(true);
    expect(name).not.toContain("exe");
    expect(name).not.toContain("payload");
  });

  it("generates a unique name per upload", () => {
    const first = buildStoredName("a.pdf", "application/pdf");
    const second = buildStoredName("a.pdf", "application/pdf");
    expect(first).not.toBe(second);
  });

  it("resolves stored files inside the upload directory", () => {
    const resolved = resolveStoredPath("../../etc/passwd");
    expect(resolved).not.toBeNull();
    expect(resolved!.startsWith(UPLOAD_DIR)).toBe(true);
    expect(resolved).not.toContain("..");
  });
});
