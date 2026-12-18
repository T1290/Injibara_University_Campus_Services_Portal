import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '@/services/api';
import { AuthRecoveryShell } from '@/components/auth/AuthRecoveryShell';
import { evaluatePassword } from '@/utils/passwordStrength';

const schema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .max(72, 'Password is too long')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

const MISSING_TOKEN_MESSAGE =
  'This password reset link is missing its token. Request a new link to continue.';

const inputClass =
  'h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pr-12 pl-11 text-sm text-[#0f233a] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10';

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs font-medium text-red-600">
      {message}
    </p>
  );
}

export function PasswordResetPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [tokenState, setTokenState] = useState(token ? 'checking' : 'invalid');
  const [tokenError, setTokenError] = useState(token ? '' : MISSING_TOKEN_MESSAGE);
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const passwordValue = useWatch({ control, name: 'newPassword' }) ?? '';
  const strength = evaluatePassword(passwordValue);
  const confirmValue = useWatch({ control, name: 'confirmPassword' }) ?? '';

  const clearServerError = () => {
    if (serverError) setServerError('');
  };

  const newPasswordField = register('newPassword', { onChange: clearServerError });
  const confirmPasswordField = register('confirmPassword', {
    onChange: clearServerError,
  });

  useEffect(() => {
    let current = true;
    if (!token) {
      setTokenState('invalid');
      setTokenError(MISSING_TOKEN_MESSAGE);
      return undefined;
    }

    setTokenState('checking');
    setTokenError('');

    api
      .get('/auth/password-reset/validate', { params: { token } })
      .then(() => {
        if (current) {
          setTokenState('valid');
          setTokenError('');
        }
      })
      .catch((error) => {
        if (current) {
          setTokenState('invalid');
          setTokenError(getApiErrorMessage(error));
        }
      });

    return () => {
      current = false;
    };
  }, [token]);

  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(
      () => navigate('/login', { replace: true }),
      3500,
    );
    return () => window.clearTimeout(timer);
  }, [success, navigate]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      const response = await api.post('/auth/password-reset/confirm', {
        token,
        newPassword: values.newPassword,
      });
      setSuccess(
        response?.data?.data?.message ||
          'Your password has been updated. You can now sign in.',
      );
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  if (success) {
    return (
      <AuthRecoveryShell
        title="Password Updated"
        subtitle="Your account is ready to use again."
      >
        <div
          role="status"
          className="inu-notif-enter flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <span>{success}</span>
        </div>
        <Link
          to="/login"
          className="btn-press mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-[#0b533b] px-5 text-sm font-bold text-white shadow-md shadow-[#0b533b]/20 transition hover:bg-[#08422f]"
        >
          Go to Sign In
        </Link>
        <p className="mt-3 text-center text-xs text-[#5d7080]">
          You will be redirected to the login page shortly.
        </p>
      </AuthRecoveryShell>
    );
  }

  if (tokenState === 'checking') {
    return (
      <AuthRecoveryShell
        title="Verifying Reset Link"
        subtitle="Please wait while we check your link."
      >
        <div
          role="status"
          className="flex items-center justify-center gap-2.5 rounded-xl bg-[#f4f8f6] px-3.5 py-6 text-sm font-medium text-[#234d3d]"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Verifying your reset link…
        </div>
      </AuthRecoveryShell>
    );
  }

  if (tokenState === 'invalid') {
    return (
      <AuthRecoveryShell
        title="Reset Link Unavailable"
        subtitle="The link may be invalid, expired, or already used."
      >
        <div
          role="alert"
          className="inu-notif-enter flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <span>{tokenError}</span>
        </div>
        <Link
          to="/forgot-password"
          className="btn-press mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-5 text-sm font-bold text-white shadow-md shadow-[#0b533b]/20 transition hover:bg-[#08422f]"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Request a New Link
        </Link>
        <p className="mt-5 text-center text-sm">
          <Link
            to="/login"
            className="font-semibold text-[#0b533b] transition hover:underline"
          >
            Back to Login
          </Link>
        </p>
      </AuthRecoveryShell>
    );
  }

  return (
    <AuthRecoveryShell
      title="Choose a New Password"
      subtitle="Your reset link was verified. Enter and confirm your new password."
      footer={
        <p className="mt-5 text-center text-sm">
          <Link
            to="/login"
            className="font-semibold text-[#0b533b] transition hover:underline"
          >
            Back to Login
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div>
          <label
            htmlFor="new-password"
            className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]"
          >
            <Lock className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
            New Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[#7f92a3]"
              aria-hidden="true"
            />
            <input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              aria-describedby={
                errors.newPassword ? 'new-password-error' : 'password-requirements'
              }
              {...newPasswordField}
              className={inputClass}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#566b7c] transition hover:bg-[#edf3f0] hover:text-[#0f233a]"
            >
              {showPassword ? (
                <EyeOff className="h-[18px] w-[18px]" />
              ) : (
                <Eye className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
          <FieldError id="new-password-error" message={errors.newPassword?.message} />

          <ul
            id="password-requirements"
            aria-label="Password requirements"
            className="mt-3 grid gap-1.5 text-xs"
          >
            {strength.rules.map((rule) => (
              <li
                key={rule.id}
                className={
                  rule.passed
                    ? 'flex items-center gap-1.5 text-emerald-700 transition-colors'
                    : 'flex items-center gap-1.5 text-[#5d7080] transition-colors'
                }
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    rule.passed ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                />
                {rule.label}
              </li>
            ))}
          </ul>

          {passwordValue && (
            <div className="inu-notif-enter mt-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#5d7080]">Password strength</span>
                <span
                  className={
                    strength.level === 'weak'
                      ? 'text-red-600'
                      : strength.level === 'medium'
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                  }
                >
                  {strength.level === 'weak'
                    ? 'Weak'
                    : strength.level === 'medium'
                      ? 'Medium'
                      : 'Strong'}
                </span>
              </div>
              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {[0, 1, 2].map((index) => (
                  <span
                    key={index}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                      strength.level === 'weak'
                        ? index === 0
                          ? 'bg-red-500'
                          : 'bg-slate-200'
                        : strength.level === 'medium'
                          ? index < 2
                            ? 'bg-amber-500'
                            : 'bg-slate-200'
                          : 'bg-emerald-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]"
          >
            <Lock className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
            Confirm Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[#7f92a3]"
              aria-hidden="true"
            />
            <input
              id="confirm-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword ? 'confirm-password-error' : undefined
              }
              {...confirmPasswordField}
              className={inputClass}
            />
            <button
              type="button"
              aria-label={
                showConfirm
                  ? 'Hide password confirmation'
                  : 'Show password confirmation'
              }
              onClick={() => setShowConfirm((value) => !value)}
              className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#566b7c] transition hover:bg-[#edf3f0] hover:text-[#0f233a]"
            >
              {showConfirm ? (
                <EyeOff className="h-[18px] w-[18px]" />
              ) : (
                <Eye className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
          <FieldError
            id="confirm-password-error"
            message={errors.confirmPassword?.message}
          />
          {confirmValue &&
            confirmValue === passwordValue &&
            !errors.confirmPassword && (
              <p className="inu-notif-enter mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Passwords
                match
              </p>
            )}
        </div>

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
              Updating password…
            </>
          ) : (
            'Update Password'
          )}
        </button>
      </form>
    </AuthRecoveryShell>
  );
}