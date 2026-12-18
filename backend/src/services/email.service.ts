import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";

export interface PasswordResetEmailInput {
  to: string;
  resetUrl: string;
  expiresMinutes: number;
  expiresAt: Date;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  reason?:
    | "CONSOLE_MODE"
    | "ETHEREAL_UNAVAILABLE"
    | "SMTP_NOT_CONFIGURED"
    | "SMTP_VERIFICATION_FAILED"
    | "EMAIL_DELIVERY_FAILED";
  /** Development-only Ethereal preview URL (never contains the raw token). */
  previewUrl?: string;
}

export function isEmailConfigured(): boolean {
  return env.mailMode === "smtp" && Boolean(env.smtpHost);
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      ...(env.smtpUser ? { auth: { user: env.smtpUser, pass: env.smtpPass } } : {}),
    });
  }
  return transporter;
}

let smtpVerified: Promise<unknown> | null = null;

/** Verifies the SMTP connection once per process before the first delivery. */
function ensureSmtpVerified(): Promise<unknown> {
  if (!smtpVerified) {
    smtpVerified = getTransporter()
      .verify()
      .catch((error: unknown) => {
        smtpVerified = null;
        throw error;
      });
  }
  return smtpVerified;
}

let etherealTransport: Transporter | null = null;

/**
 * Ethereal is Nodemailer's official test SMTP service. Credentials are created
 * on demand and held in memory only - never logged or persisted.
 */
async function getEtherealTransport(): Promise<Transporter> {
  if (etherealTransport) return etherealTransport;
  const account = await nodemailer.createTestAccount();
  etherealTransport = nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
  });
  return etherealTransport;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildPasswordResetEmailText(input: PasswordResetEmailInput): string {
  return [
    "INU CampServe - Injibara University Campus Services",
    "",
    "A password reset was requested for your INU CampServe account.",
    "",
    "Open this link to choose a new password:",
    input.resetUrl,
    "",
    `The link expires in ${input.expiresMinutes} minutes and can be used only once.`,
    "",
    "If the link has expired, request a new one from the Forgot Password page.",
    "",
    "If you did not request a password reset, you can safely ignore this email;",
    "your password will not change.",
    "",
    "INU CampServe administrators will never ask you to disclose your password.",
  ].join("\n");
}

export function buildPasswordResetEmailHtml(input: PasswordResetEmailInput): string {
  const safeUrl = escapeHtml(input.resetUrl);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f8f6;font-family:'Segoe UI',Arial,sans-serif;color:#0f233a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f8f6;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e0ebe5;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:#0b533b;padding:28px 32px;">
                <p style="margin:0;font-size:20px;font-weight:800;color:#ffffff;letter-spacing:0.02em;">INU CampServe</p>
                <p style="margin:6px 0 0;font-size:13px;color:#c9e5d8;">Injibara University &middot; Campus Services Portal</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px;font-size:22px;color:#0f233a;">Reset your password</h1>
                <p style="margin:0 0 8px;font-size:15px;line-height:24px;color:#3f5566;">
                  A password reset was requested for the INU CampServe account registered with this email address.
                </p>
                <p style="margin:0 0 24px;font-size:15px;line-height:24px;color:#3f5566;">
                  Click the button below to choose a new password.
                </p>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="border-radius:10px;background:#0b533b;">
                      <a href="${safeUrl}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Reset Password</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#5d7080;">
                  This link expires in <strong>${input.expiresMinutes} minutes</strong> and can be used only once.
                  If it has expired, request a new one from the Forgot Password page.
                </p>
                <p style="margin:0 0 24px;font-size:13px;line-height:20px;color:#5d7080;word-break:break-all;">
                  If the button does not work, copy this address into your browser:<br/>
                  <a href="${safeUrl}" style="color:#0b533b;">${safeUrl}</a>
                </p>
                <div style="border-top:1px solid #eaf1ed;padding-top:16px;">
                  <p style="margin:0;font-size:12px;line-height:19px;color:#6d7f8e;">
                    <strong>Security notice:</strong> if you did not request a password reset, please ignore this email.
                    Your password will not change unless you open the link and set a new one.
                    INU CampServe administrators will never ask you to disclose your password.
                  </p>
                </div>
              </td>
            </tr>
            <tr>
              <td style="background:#f8fbf9;padding:18px 32px;border-top:1px solid #eaf1ed;">
                <p style="margin:0;font-size:11px;color:#7f92a3;">Injibara University &middot; INU CampServe &middot; Automated message, please do not reply.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Sends the reset email according to MAIL_MODE.
 * - `console`: prints the reset URL and expiry to the backend terminal (development only).
 * - `ethereal`: sends to Nodemailer's official test SMTP account and logs the
 *   browser preview URL (development only; disabled in production).
 * - `smtp`: verifies the connection and delivers through Nodemailer.
 * Delivery problems are reported honestly and never surface in API responses.
 */
export async function sendPasswordResetEmail(
  input: PasswordResetEmailInput,
): Promise<EmailDeliveryResult> {
  if (env.mailMode === "console") {
    if (env.nodeEnv === "production") {
      console.error(
        "[mail] MAIL_MODE=console is not allowed in production - no reset email was sent.",
      );
      return { delivered: false, reason: "CONSOLE_MODE" };
    }
    console.log("[mail][console][development-only] INU CampServe password reset");
    console.log(`[mail][console][development-only] To: ${input.to}`);
    console.log(`[mail][console][development-only] Reset URL: ${input.resetUrl}`);
    console.log(
      `[mail][console][development-only] Expires: ${input.expiresAt.toISOString()} (${input.expiresMinutes} minutes)`,
    );
    return { delivered: false, reason: "CONSOLE_MODE" };
  }

  if (env.mailMode === "ethereal") {
    if (env.nodeEnv === "production") {
      console.error(
        "[mail] MAIL_MODE=ethereal is a development preview and is disabled in production - no email was sent.",
      );
      return { delivered: false, reason: "ETHEREAL_UNAVAILABLE" };
    }

    try {
      const info = await (await getEtherealTransport()).sendMail({
        from: env.smtpFrom,
        to: input.to,
        subject: "Reset your INU CampServe password",
        text: buildPasswordResetEmailText(input),
        html: buildPasswordResetEmailHtml(input),
      });
      const preview = nodemailer.getTestMessageUrl(info);
      const previewUrl = typeof preview === "string" ? preview : undefined;

      console.log("[mail][ethereal][development-only] Test email sent (not to a real inbox).");
      if (previewUrl) {
        console.log(`[mail][ethereal][development-only] Preview: ${previewUrl}`);
      } else {
        console.log("[mail][ethereal][development-only] Preview URL was not available.");
      }
      return { delivered: true, ...(previewUrl ? { previewUrl } : {}) };
    } catch (error) {
      // Never log credentials or the reset link on failure.
      etherealTransport = null;
      console.error(
        `[mail] Ethereal preview failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
      return { delivered: false, reason: "ETHEREAL_UNAVAILABLE" };
    }
  }

  if (!env.smtpHost) {
    console.error(
      "[mail] MAIL_MODE=smtp but SMTP_HOST is not configured - the password reset email was NOT delivered.",
    );
    return { delivered: false, reason: "SMTP_NOT_CONFIGURED" };
  }

  try {
    await ensureSmtpVerified();
  } catch (error) {
    console.error(
      `[mail] SMTP connection verification failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return { delivered: false, reason: "SMTP_VERIFICATION_FAILED" };
  }

  try {
    await getTransporter().sendMail({
      from: env.smtpFrom,
      to: input.to,
      subject: "Reset your INU CampServe password",
      text: buildPasswordResetEmailText(input),
      html: buildPasswordResetEmailHtml(input),
    });
    return { delivered: true };
  } catch (error) {
    // Never log the reset link or SMTP credentials on failure.
    console.error(
      `[email] Password reset email delivery failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return { delivered: false, reason: "EMAIL_DELIVERY_FAILED" };
  }
}
