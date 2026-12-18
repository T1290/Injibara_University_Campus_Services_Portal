import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '@/services/api';
import { AuthRecoveryShell } from '@/components/auth/AuthRecoveryShell';

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .max(255, 'Email is too long')
    .email('Enter a valid university email address'),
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
    defaultValues: { email: '' },
  });

  const emailField = register('email', {
    onChange: () => {
      if (sent) setSent('');
      if (serverError) setServerError('');
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    setSent('');
    try {
      const response = await api.post('/auth/password-reset/request', {
        email: values.email.trim(),
      });
      const message =
        response?.data?.data?.message ||
        'If an account matches that university email, a password reset link has been sent.';
      setSent(message);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  return (
    <AuthRecoveryShell
      title="Forgot Your Password?"
      subtitle="Enter your registered university email address to receive a password reset link."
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
            htmlFor="forgot-email"
            className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]"
          >
            <Mail className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
            University Email
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            placeholder="name@inu.edu.et"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'forgot-email-error' : undefined}
            {...emailField}
            className="h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-4 text-sm text-[#0f233a] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10"
          />
          {errors.email && (
            <p
              id="forgot-email-error"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {errors.email.message}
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
            <span>{sent}</span>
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
      </form>
    </AuthRecoveryShell>
  );
}