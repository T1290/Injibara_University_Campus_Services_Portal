import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { api, getApiErrorMessage } from '@/services/api';
import { AuthRecoveryShell } from '@/components/auth/AuthRecoveryShell';
import { evaluatePassword } from '@/utils/passwordStrength';
import { resolvePostLoginPath } from '@/utils/roleRouting';
import { formatDisplayName } from '@/utils/format';

const MIN_LENGTH = 12;

const schema = z
  .object({
    newPassword: z
      .string()
      .min(MIN_LENGTH, `Use at least ${MIN_LENGTH} characters`)
      .max(72, 'Password must be at most 72 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export function FirstLoginPage() {
  const { user, updateSession, logout } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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
  const confirmValue = useWatch({ control, name: 'confirmPassword' }) ?? '';
  const strength = evaluatePassword(passwordValue, { minLength: MIN_LENGTH });

  useEffect(() => {
    document.title = 'First login | INU CampServe';
  }, []);

  if (!user?.mustChangePassword) {
    return <Navigate to="/workspace" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      const response = await api.post('/auth/first-login/change-password', {
        newPassword: values.newPassword,
      });
      const payload = response.data.data;
      updateSession(payload.token, payload.user);
      navigate(resolvePostLoginPath(payload.user), { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AuthRecoveryShell
      title="Welcome to INU CampServe"
      subtitle="Your account is ready. Create a personal password to continue."
    >
      <div className="mb-5 rounded-xl bg-[#f4f8f6] px-3.5 py-3 text-xs leading-5 text-[#3f5566]">
        <p className="font-semibold text-[#0f233a]">{formatDisplayName(user?.fullName) || 'CampServe user'}</p>
        {user?.userCode && <p className="font-mono text-[#0b533b]">{user.userCode}</p>}
        {user?.email && <p>{user.email}</p>}
      </div>

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="first-login-password" className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]">
            <Lock className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
            New Password
          </label>
          <div className="relative">
            <input
              id="first-login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              aria-describedby="first-login-requirements"
              {...register('newPassword')}
              className="h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-4 pr-12 text-sm text-[#0f233a] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#566b7c] transition hover:bg-[#edf3f0] hover:text-[#0f233a]"
            >
              {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </div>
          {errors.newPassword && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.newPassword.message}</p>}
        </div>

        <div>
          <label htmlFor="first-login-confirm" className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]">
            <Lock className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
            Confirm New Password
          </label>
          <div className="relative">
            <input
              id="first-login-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
              className="h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-4 pr-12 text-sm text-[#0f233a] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10"
            />
            <button
              type="button"
              aria-label={showConfirm ? 'Hide password confirmation' : 'Show password confirmation'}
              onClick={() => setShowConfirm((value) => !value)}
              className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#566b7c] transition hover:bg-[#edf3f0] hover:text-[#0f233a]"
            >
              {showConfirm ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </div>
          {errors.confirmPassword && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.confirmPassword.message}</p>}
          {confirmValue && confirmValue === passwordValue && !errors.confirmPassword && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Passwords match
            </p>
          )}
        </div>

        <div id="first-login-requirements" className="rounded-xl border border-[#eef3f1] bg-[#f8fbf9] px-3.5 py-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5d7080]">Password Requirements</p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {strength.rules.map((rule) => (
              <li
                key={rule.id}
                className={`flex items-center gap-1.5 text-xs ${rule.passed ? 'font-semibold text-[#0b533b]' : 'text-[#64748B]'}`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${rule.passed ? 'bg-emerald-600' : 'bg-slate-300'}`} />
                {rule.label}
              </li>
            ))}
          </ul>
          {passwordValue && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#5d7080]">Password strength</span>
                <span className={strength.level === 'weak' ? 'text-red-600' : strength.level === 'medium' ? 'text-amber-600' : 'text-emerald-700'}>
                  {strength.level === 'weak' ? 'Weak' : strength.level === 'medium' ? 'Medium' : 'Strong'}
                </span>
              </div>
              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {[0, 1, 2].map((index) => (
                  <span key={index} className={`h-1.5 flex-1 rounded-full ${
                    strength.level === 'weak'
                      ? index === 0 ? 'bg-red-500' : 'bg-slate-200'
                      : strength.level === 'medium'
                        ? index < 2 ? 'bg-amber-500' : 'bg-slate-200'
                        : 'bg-emerald-600'
                  }`} />
                ))}
              </div>
            </div>
          )}
        </div>

        {serverError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-press flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#0b533b] px-5 text-sm font-bold text-white shadow-md shadow-[#0b533b]/20 transition hover:bg-[#08422f] disabled:cursor-not-allowed disabled:opacity-65"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {isSubmitting ? 'Saving…' : 'Set Password and Continue'}
        </button>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={signingOut}
          className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-[#5d7080] hover:text-[#0f233a] hover:underline disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </form>
    </AuthRecoveryShell>
  );
}
