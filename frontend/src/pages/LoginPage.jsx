import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Headset,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { AuthLoading } from '@/components/RouteGuards';
import { getApiErrorMessage } from '@/services/api';
import { resolvePostLoginPath } from '@/utils/roleRouting';
import universityLogo from '@/assets/Injibara_University_Logo_Transparent.png';
import campusGate from '@/assets/Injibara_University_Campus_Gate.jpg';

const schema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Email or CampServe ID is required')
    .max(255, 'This value is too long')
    .refine(
      (value) => !value.includes('@') || z.string().email().safeParse(value).success,
      'Enter a valid university email address',
    ),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(72, 'Password is too long'),
});

const SERVICE_HIGHLIGHTS = [
  { icon: GraduationCap, line1: 'Academic', line2: 'Services' },
  { icon: FileText, line1: 'Administrative', line2: 'Services' },
  { icon: Headset, line1: 'Support', line2: 'Services' },
];

export function LoginPage() {
  const { login, user, loading, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const clearServerError = () => {
    if (serverError) setServerError('');
  };

  const identifierField = register('identifier', { onChange: clearServerError });
  const passwordField = register('password', { onChange: clearServerError });

  if (loading) return <AuthLoading />;
  if (user) {
    return (
      <Navigate
        to={resolvePostLoginPath(user, location.state?.from)}
        replace
      />
    );
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    try {
      const signedInUser = await login(values.identifier, values.password);
      navigate(resolvePostLoginPath(signedInUser, location.state?.from), {
        replace: true,
      });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#f4f8f6] text-[#0f233a]">
      {/* Background layer: upper-right sage waves + desktop lower-left campus gate */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-28 -top-24 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle_at_center,rgba(11,83,59,0.08),transparent_70%)]" />
        <svg
          viewBox="0 0 1440 520"
          preserveAspectRatio="none"
          className="absolute right-0 top-0 h-[340px] w-full opacity-75 lg:h-[460px]"
        >
          <path d="M840,0 C1020,115 1195,95 1440,25 L1440,0 Z" fill="#dfece5" />
          <path
            d="M1010,0 C1165,155 1295,180 1440,125 L1440,0 Z"
            fill="#d0e4da"
            opacity="0.7"
          />
        </svg>

        <div className="absolute bottom-[40px] left-0 hidden h-[280px] w-[58%] lg:block xl:h-[320px] xl:w-[56%]">
          <img
            src={campusGate}
            alt=""
            className="h-full w-full object-cover object-[center_28%]"
          />
          <div className="absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-[#f4f8f6] via-[#f4f8f6]/55 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-[30%] bg-gradient-to-l from-[#f4f8f6] via-[#f4f8f6]/75 to-transparent" />
        </div>
      </div>

      {/* Main split-screen content */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-center px-4 pb-6 pt-6 sm:px-8 sm:pt-8 lg:px-12 lg:pb-2 lg:pt-8">
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-10 xl:gap-14">
          {/* LEFT SECTION — University Branding */}
          <section
            aria-label="Injibara University branding"
            className="mx-auto flex w-full max-w-[520px] flex-col lg:mx-0 lg:max-w-none lg:pb-[215px] xl:pb-[245px]"
          >
            <header className="flex flex-wrap items-center gap-3.5 sm:gap-5">
              <div className="flex items-center gap-3">
                <img
                  src={universityLogo}
                  alt="Injibara University official seal"
                  className="h-12 w-12 shrink-0 object-contain sm:h-16 sm:w-16"
                />
                <div className="text-[13px] font-bold uppercase leading-[1.2] tracking-[0.04em] text-[#0b4f39] sm:text-[15px]">
                  <span className="block">Injibara</span>
                  <span className="block">University</span>
                </div>
              </div>

              <span aria-hidden="true" className="h-9 w-px bg-[#0b4f39]/30 sm:h-11" />

              <div>
                <p className="text-lg font-bold leading-tight tracking-tight text-[#0f233a] sm:text-[22px]">
                  INU CampServe
                </p>
                <p className="text-xs font-medium text-[#3b554a] sm:text-sm">
                  Campus Services Portal
                </p>
              </div>
            </header>

            <div className="mt-5 sm:mt-7 lg:mt-8">
              <h1 className="text-[1.7rem] font-extrabold leading-[1.15] tracking-tight text-[#0f233a] sm:text-[2.2rem] xl:text-[2.75rem]">
                <span className="block">Your Campus. Your Services.</span>
                <span className="mt-0.5 block text-[#0b533b]">
                  One Connected Portal.
                </span>
              </h1>
              <svg
                aria-hidden="true"
                viewBox="0 0 340 12"
                className="mt-2.5 h-2.5 w-52 sm:w-72"
                preserveAspectRatio="none"
              >
                <path d="M2,8 Q140,2 336,4 Q170,8 2,11 Z" fill="#0b533b" />
              </svg>
            </div>

            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-[#2c3e50] sm:mt-4 sm:text-[17px] sm:leading-7">
              Access, request, and track essential university services through one
              secure and centralized platform.
            </p>

            <div className="mt-6 hidden items-center justify-between gap-2 sm:flex lg:mt-7 lg:max-w-[520px]">
              {SERVICE_HIGHLIGHTS.map((item, index) => {
                const Icon = item.icon;
                return (
                  <div key={item.line1} className="flex flex-1 items-center">
                    <div className="flex flex-1 flex-col items-center text-center">
                      <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-[#e3f1e9] text-[#0b533b] ring-1 ring-[#0b533b]/10">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-[13px] font-semibold leading-tight text-[#0f233a]">
                        {item.line1}
                        <br />
                        {item.line2}
                      </span>
                    </div>
                    {index < SERVICE_HIGHLIGHTS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="h-14 w-px shrink-0 bg-[#0b533b]/20"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT SECTION — Elevated White Login Card */}
          <section
            aria-label="Sign in form"
            className="mx-auto w-full max-w-[520px] rounded-[20px] border border-[#e0ebe5] bg-white p-6 shadow-[0_22px_50px_-12px_rgba(15,35,58,0.12)] sm:p-9 lg:mx-0 lg:ml-auto lg:max-w-[460px]"
          >
            <div className="mb-3 flex items-center justify-end gap-2 text-xs font-medium text-[#2c5e4c]">
              <ShieldCheck className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
              <span aria-hidden="true" className="h-3.5 w-px bg-[#cbd8d1]" />
              <span>Secure Access</span>
            </div>

            <div>
              <h2 className="text-[1.75rem] font-bold tracking-tight text-[#0f233a] sm:text-[2rem]">
                Welcome Back
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4b5e6f]">
                Sign in to access your university campus services workspace.
              </p>
              <div
                aria-hidden="true"
                className="mt-3.5 h-[2px] w-24 rounded-full bg-gradient-to-r from-[#0b533b] to-[#0b533b]/15"
              />
            </div>

            <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="identifier"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]"
                >
                  <Mail className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
                  <span>University Email or CampServe ID</span>
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[#7f92a3]"
                    aria-hidden="true"
                  />
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    aria-invalid={Boolean(errors.identifier)}
                    aria-describedby={errors.identifier ? 'identifier-error' : undefined}
                    {...identifierField}
                    placeholder="name@inu.edu.et or INU-STD-2026-0001"
                    className="h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pr-4 pl-11 text-sm text-[#0f233a] placeholder-[#8b9cac] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10"
                  />
                </div>
                {errors.identifier && (
                  <p
                    id="identifier-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.identifier.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0f233a]"
                >
                  <Lock className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
                  <span>Password</span>
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[#7f92a3]"
                    aria-hidden="true"
                  />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={
                      errors.password ? 'password-error' : undefined
                    }
                    {...passwordField}
                    placeholder="Enter your password"
                    className="h-12 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pr-12 pl-11 text-sm text-[#0f233a] placeholder-[#8b9cac] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-4 focus:ring-[#0b533b]/10"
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
                {errors.password && (
                  <p
                    id="password-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#0b533b] transition hover:text-[#083d2b] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>

              {sessionExpired && !serverError && (
                <div
                  role="status"
                  className="inu-notif-enter flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>Your session expired. Sign in again to continue.</span>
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
                    <span>Signing In…</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-[#d6e9dd] bg-[#eef6f1] px-4 py-3 text-xs font-medium text-[#1b4636] sm:text-[13px]">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#0b533b]"
                aria-hidden="true"
              />
              <span>
                Your access is protected{' '}
                <span className="underline decoration-[#0b533b]/50 underline-offset-2">
                  and secure.
                </span>
              </span>
            </div>
          </section>

          {/* Mobile/Tablet Service Highlights & Compact Campus Preview (< lg) */}
          <section
            aria-label="Campus services and grounds"
            className="mx-auto w-full max-w-[520px] space-y-5 lg:hidden"
          >
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#e0ebe5] bg-white/80 px-3 py-4 sm:hidden">
              {SERVICE_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.line1}
                    className="flex flex-col items-center text-center"
                  >
                    <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#e3f1e9] text-[#0b533b]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-semibold leading-tight text-[#0f233a]">
                      {item.line1}
                      <br />
                      {item.line2}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="relative h-40 overflow-hidden rounded-2xl border border-[#d9e7df] shadow-sm sm:h-48">
              <img
                src={campusGate}
                alt="Injibara University main entrance gate"
                className="h-full w-full object-cover object-[center_35%]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#084733]/75 to-transparent"
              />
              <p className="absolute bottom-3 left-4 text-xs font-semibold tracking-wide text-white/95">
                Injibara University Main Campus
              </p>
            </div>
          </section>
        </div>
      </main>

      {/* Curved Deep Forest Green Footer */}
      <footer className="relative z-20 mt-auto w-full pt-4 lg:pt-0">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          className="pointer-events-none block h-10 w-full sm:h-14 lg:h-16"
        >
          <path
            d="M0,18 C240,68 480,92 840,90 C1120,88 1310,55 1440,26 L1440,110 L0,110 Z"
            fill="#166248"
          />
          <path
            d="M0,48 C290,94 640,104 980,82 C1200,68 1345,42 1440,18 L1440,110 L0,110 Z"
            fill="#084733"
          />
        </svg>

        <div className="bg-[#084733] px-4 pb-4 pt-1 text-emerald-50/95 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-2 text-center text-xs sm:flex-row sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
              <span>© 2026 Injibara University. All rights reserved.</span>
              <span
                aria-hidden="true"
                className="hidden text-emerald-300/60 sm:inline"
              >
                |
              </span>
              <span className="font-medium text-emerald-100">INU CampServe</span>
            </div>
            <p className="italic text-emerald-100/90">
              Building a Smarter University Together
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}