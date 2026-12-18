import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '@/services/api';
import { AuthRecoveryShell } from '@/components/auth/AuthRecoveryShell';

const GENERIC_MESSAGE = 'If an active account matches, a reset link has been sent.';

const schema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Enter your university email or university ID')
    .max(255, 'This value is too long')
    .refine(
      (value) => !value.includes('@') || z.string().email().safeParse(value).success,
      'Enter a valid university email address',
    ),
});

export function ForgotPasswordPage() {
  const [sent, setSent] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '' },
  });

  const identifierField = register('identifier', {
    onChange: () => {
      if (sent) setSent('');
      if (serverError) setServerError('');
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    setSent('');
    const identifier = values.identifier.trim();
    try {
      const response = await api.post(
        '/auth/forgot-password',
        identifier.includes('@') ? { email: identifier } : { universityId: identifier },
      );
      setSent(response?.data?.data?.message || GENERIC_MESSAGE);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  return (
    <AuthRecoveryShell
      title="Forgot Your Password?"
      subtitle="Enter your registered university email address or university ID to receive a password reset link."
      footer={
        <p className="mt-5 text-center text-sm">
          <Link
            to="/login"
            className="font-semibold text-[#0b533b] transition hover:text-[#083d2b] hover:underline"
          >
            Back to Login
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div>
          <label
            htmlFor="forgot-identifier"
            className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]"
          >
            <Mail className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
            University Email or University ID
          </label>
          <input
            id="forgot-identifier"
            type="text"
            autoComplete="username"
            placeholder="name@inu.edu.et or INU12345"
            aria-invalid={Boolean(errors.identifier)}
            aria-describedby={errors.identifier ? 'forgot-identifier-error' : undefined}
            {...identifierField}
            className="h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-4 text-sm text-[#0f233a] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10"
          />
          {errors.identifier && (
            <p
              id="forgot-identifier-error"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.identifier.message}
            </p>
          )}
        </div>

        {sent && (
          <div
            role="status"
            className="inu-notif-enter flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">{sent}</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5">
                <li>Open the reset link sent to your registered university email inbox.</li>
                <li>If you do not see it, check your spam or junk folder.</li>
                <li>The link expires after 20 minutes - request a new one if it has expired.</li>
              </ul>
            </div>
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="inu-notif-enter flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <span>{serverError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-press flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#0b533b] px-5 text-sm font-bold text-white shadow-md shadow-[#0b533b]/20 transition hover:bg-[#08422f] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending…
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Reset Link
            </>
          )}
        </button>

        <p className="rounded-xl bg-[#f4f8f6] px-3.5 py-3 text-xs leading-5 text-[#4b5e6f]">
          If you cannot access your registered email address, contact your system
          administrator or university IT helpdesk for assistance.
        </p>
      </form>
    </AuthRecoveryShell>
  );
}
