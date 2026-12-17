import { describe, expect, it } from "vitest";
import {
  buildPasswordResetEmailHtml,
  buildPasswordResetEmailText,
} from "../../src/services/email.service";

const input = {
  to: "demo.student@inu.edu.et",
  resetUrl: "https://portal.inu.edu.et/reset-password?token=abc123",
  expiresMinutes: 30,
};

describe("password reset email content", () => {
  it("includes branding, the reset link, expiry and a security notice in HTML", () => {
    const html = buildPasswordResetEmailHtml(input);
    expect(html).toContain("INU CampServe");
    expect(html).toContain("Injibara University");
    expect(html).toContain(input.resetUrl);
    expect(html).toContain("Reset Password");
    expect(html).toContain("30 minutes");
    expect(html).toContain("Security notice");
    expect(html).toContain("did not request");
  });

  it("includes the link, expiry and security notice in the text version", () => {
    const text = buildPasswordResetEmailText(input);
    expect(text).toContain(input.resetUrl);
    expect(text).toContain("30 minutes");
    expect(text).toContain("ignore this email");
  });

  it("escapes HTML metacharacters in the link", () => {
    const html = buildPasswordResetEmailHtml({
      ...input,
      resetUrl: "https://portal.inu.edu.et/reset-password?token=a&next=<b>",
    });
    expect(html).toContain("a&amp;next=&lt;b&gt;");
    expect(html).not.toContain("<b>");
  });
});
