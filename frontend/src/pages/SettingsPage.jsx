import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Bell,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  Loader2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { userApi } from '@/services/userApi';
import {
  ErrorAlert,
  PageHeader,
  StatusBadge,
  SuccessBanner,
} from '@/components/admin/AdminUi';
import BackToWorkspaceButton from '@/components/ui/BackToWorkspaceButton';
import { formatDateTime } from '@/components/admin/adminFormatters';
import { formatDisplayName } from '@/utils/format';

const SIDEBAR_STORAGE_KEY = 'inu-campserve.admin-sidebar-collapsed';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(72),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

function PasswordRequirement({ met, label }) {
  return (
    <li
      className={`flex items-center gap-1.5 text-xs transition-colors ${
        met ? 'font-semibold text-[#0b533b]' : 'text-[#64748B]'
      }`}
    >
      {met ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
      ) : (
        <Circle className="h-3.5 w-3.5 shrink-0 text-[#cbd5e1]" aria-hidden="true" />
      )}
      <span>{label}</span>
    </li>
  );
}

/**
 * Shared account settings page. Used by every role (standalone route
 * `/settings`) and by the System Administrator inside the admin workspace
 * (`/workspace/settings`). The compact-sidebar preference is admin-only
 * because only the admin layout has a collapsible rail.
 */
export function SettingsPage({ standalone = false }) {
  const { user, updateSession } = useAuth();
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const canUseSidebarPreference = (user?.roles ?? []).some(
    (role) => role.code === 'SYSTEM_ADMIN',
  );

  const [compactSidebar, setCompactSidebar] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [appSettings, setAppSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaved, setSettingsSaved] = useState('');
  const [savingPreference, setSavingPreference] = useState('');

  useEffect(() => {
    let current = true;
    userApi
      .getSettings()
      .then((data) => {
        if (current) setAppSettings(data);
      })
      .catch((reason) => {
        if (current) setSettingsError(getApiErrorMessage(reason));
      })
      .finally(() => {
        if (current) setSettingsLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  const toggleNotification = async (key) => {
    if (!appSettings || savingPreference) return;
    const value = !appSettings.notificationPreferences[key];
    setSavingPreference(key);
    setSettingsError('');
    setSettingsSaved('');
    try {
      const updated = await userApi.updateSettings({
        notificationPreferences: { [key]: value },
      });
      setAppSettings(updated);
      setSettingsSaved('Notification preferences saved.');
    } catch (reason) {
      setSettingsError(getApiErrorMessage(reason));
    } finally {
      setSavingPreference('');
    }
  };

  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const newPasswordValue = useWatch({ control: form.control, name: 'newPassword' }) || '';
  const confirmPasswordValue = useWatch({ control: form.control, name: 'confirmPassword' }) || '';

  const checks = {
    length: newPasswordValue.length >= 8,
    letter: /[A-Za-z]/.test(newPasswordValue),
    number: /[0-9]/.test(newPasswordValue),
    match: Boolean(confirmPasswordValue) && newPasswordValue === confirmPasswordValue,
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError('');
    setSuccessMsg('');
    try {
      const payload = await adminApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      updateSession(payload.token, payload.user);
      form.reset();
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setSuccessMsg(
        'Your password was updated and your active session token was refreshed.',
      );
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  });

  const handlePreferenceChange = (checked) => {
    setCompactSidebar(checked);
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(checked));
    } catch {
      // Ignore storage errors
    }
  };

  const inputClass =
    'h-11 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-3.5 pr-11 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-2 focus:ring-[#0b533b]/15';

  const content = (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Review your account profile, change your password securely, and adjust portal preferences."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Information */}
        <section className="surface-card inu-notif-enter p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6f3ec] text-[#0b533b] ring-1 ring-[#0b533b]/10">
              <User className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0f233a]">Account Information</h3>
              <p className="text-xs text-[#5d7080]">Authenticated profile from CampServe</p>
            </div>
          </div>

          <dl className="mt-5 divide-y divide-[#eef3f1] border-t border-[#eaf1ed] text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[#5d7080]">Full Name</dt>
              <dd className="text-right font-semibold text-[#0f233a]">
                {formatDisplayName(user?.fullName) || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[#5d7080]">University Email</dt>
              <dd className="truncate text-right font-medium text-[#0f233a]">
                {user?.email || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[#5d7080]">University ID</dt>
              <dd className="text-right font-medium text-[#0f233a] tabular-nums">
                {user?.universityId || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[#5d7080]">Department</dt>
              <dd className="text-right font-medium text-[#0f233a]">
                {user?.department || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[#5d7080]">Account Status</dt>
              <dd>{user?.status ? <StatusBadge value={user.status} /> : '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[#5d7080]">Last Login</dt>
              <dd className="text-right text-[#0f233a] tabular-nums">
                {formatDateTime(user?.lastLoginAt)}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="pt-0.5 text-[#5d7080]">Assigned Roles</dt>
              <dd className="flex flex-wrap justify-end gap-1.5">
                {user?.roles?.length ? (
                  user.roles.map((r) => (
                    <span
                      key={r.code}
                      className="rounded-md bg-[#eef6f1] px-2.5 py-0.5 text-xs font-semibold text-[#0b533b] ring-1 ring-[#0b533b]/10"
                    >
                      {r.name}
                    </span>
                  ))
                ) : (
                  <span className="text-[#64748B]">—</span>
                )}
              </dd>
            </div>
          </dl>

          {canUseSidebarPreference && (
            <div className="mt-5 border-t border-[#eaf1ed] pt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#5d7080]">
                Workspace Preferences
              </h4>
              <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#dce8e1] bg-[#f8fbf9] px-4 py-3.5 transition hover:border-[#b7cfc0]">
                <div>
                  <p className="text-sm font-semibold text-[#0f233a]">
                    Compact sidebar rail
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Default sidebar to icon rail on desktop screens
                  </p>
                </div>
                <span className="relative inline-flex shrink-0 items-center">
                  <input
                    type="checkbox"
                    checked={compactSidebar}
                    onChange={(e) => handlePreferenceChange(e.target.checked)}
                    className="peer sr-only"
                  />
                  <span className="h-6 w-11 rounded-full bg-[#cbd5e1] transition-colors peer-checked:bg-[#0b533b] peer-focus-visible:ring-2 peer-focus-visible:ring-[#6ee7b7] peer-focus-visible:ring-offset-2" />
                  <span className="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-5" />
                </span>
              </label>
            </div>
          )}
        </section>

        {/* Change Password */}
        <section
          style={{ animationDelay: '60ms' }}
          className="surface-card inu-notif-enter p-6"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6f3ec] text-[#0b533b] ring-1 ring-[#0b533b]/10">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0f233a]">Change Password</h3>
              <p className="text-xs text-[#5d7080]">
                Updating your password revokes older bearer tokens automatically
              </p>
            </div>
          </div>

          <form
            onSubmit={onSubmit}
            className="mt-5 space-y-4 border-t border-[#eaf1ed] pt-5"
            noValidate
          >
            <div>
              <label htmlFor="current-password" className="field-label mb-1.5 block text-xs">
                Current Password
              </label>
              <div className="relative">
                <input
                  id="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...form.register('currentPassword')}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#edf6f1] hover:text-[#0b533b]"
                >
                  {showCurrent ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {form.formState.errors.currentPassword && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {form.formState.errors.currentPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-password" className="field-label mb-1.5 block text-xs">
                New Password
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  {...form.register('newPassword')}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#edf6f1] hover:text-[#0b533b]"
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {form.formState.errors.newPassword && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {form.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="confirm-password" className="field-label mb-1.5 block text-xs">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  {...form.register('confirmPassword')}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#edf6f1] hover:text-[#0b533b]"
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {form.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {form.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#eef3f1] bg-[#f8fbf9] px-3.5 py-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5d7080]">
                Password Requirements
              </p>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                <PasswordRequirement met={checks.length} label="At least 8 characters" />
                <PasswordRequirement met={checks.letter} label="Includes a letter" />
                <PasswordRequirement met={checks.number} label="Includes a number" />
                <PasswordRequirement met={checks.match} label="Passwords match" />
              </ul>
            </div>

            {serverError && (
              <div className="inu-notif-enter">
                <ErrorAlert message={serverError} />
              </div>
            )}
            {successMsg && (
              <div className="inu-notif-enter">
                <SuccessBanner message={successMsg} onDismiss={() => setSuccessMsg('')} />
              </div>
            )}

            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="btn-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#08422f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {form.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {form.formState.isSubmitting ? 'Updating Password…' : 'Update Password'}
            </button>
          </form>
        </section>

        {/* Notification preferences (enforced by the backend) */}
        <section style={{ animationDelay: '120ms' }} className="surface-card inu-notif-enter p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6f3ec] text-[#0b533b] ring-1 ring-[#0b533b]/10">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0f233a]">Notification preferences</h3>
              <p className="text-xs text-[#5d7080]">Choose which in-app updates you receive</p>
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-[#eaf1ed] pt-5">
            {settingsLoading ? (
              <p className="flex items-center gap-2 text-sm text-[#5d7080]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading preferences…
              </p>
            ) : appSettings ? (
              [
                ['requestUpdates', 'Request updates', 'Status changes, clarifications and resolutions on your requests.'],
                ['assignments', 'Assignment updates', 'When a request is assigned or reassigned to you.'],
                ['announcements', 'Service announcements', 'Published notices from campus service teams.'],
              ].map(([key, title, description]) => (
                <label key={key} className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#e5eeea] bg-[#f8fbf9] px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0f233a]">{title}</p>
                    <p className="text-xs leading-5 text-[#64748B]">{description}</p>
                  </div>
                  <span className="relative inline-flex shrink-0 items-center">
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      checked={appSettings.notificationPreferences[key]}
                      disabled={Boolean(savingPreference)}
                      onChange={() => void toggleNotification(key)}
                    />
                    <span className="h-6 w-11 rounded-full bg-[#cbd5e1] transition-colors peer-checked:bg-[#0b533b] peer-focus-visible:ring-2 peer-focus-visible:ring-[#6ee7b7] peer-focus-visible:ring-offset-2" />
                    <span className="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-5" />
                  </span>
                </label>
              ))
            ) : null}

            {settingsError && <ErrorAlert message={settingsError} />}
            {settingsSaved && (
              <SuccessBanner message={settingsSaved} onDismiss={() => setSettingsSaved('')} />
            )}
            <p className="text-xs leading-5 text-[#64748B]">
              Security and administrative messages cannot be disabled.
            </p>
          </div>
        </section>

        {/* Language */}
        <section style={{ animationDelay: '180ms' }} className="surface-card inu-notif-enter p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6f3ec] text-[#0b533b] ring-1 ring-[#0b533b]/10">
              <Languages className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0f233a]">Language</h3>
              <p className="text-xs text-[#5d7080]">Display language for your workspace</p>
            </div>
          </div>

          <div className="mt-5 border-t border-[#eaf1ed] pt-5">
            <label htmlFor="language-select" className="field-label mb-1.5 block text-xs">
              Display language
            </label>
            <select
              id="language-select"
              value="en"
              disabled
              className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm text-[#10233F] disabled:cursor-not-allowed disabled:bg-slate-50"
            >
              <option value="en">English</option>
            </select>
            <p className="mt-1.5 text-xs leading-5 text-[#64748B]">
              English is the only language currently available. Additional languages will
              appear here once they are implemented.
            </p>
          </div>
        </section>
      </div>
    </div>
  );

  if (!standalone) return content;

  return (
    <div>
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <BackToWorkspaceButton className="mb-5" />
        {content}
      </div>
    </div>
  );
}
