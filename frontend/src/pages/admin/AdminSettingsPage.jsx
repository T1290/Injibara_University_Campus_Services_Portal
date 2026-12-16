import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { ErrorAlert, PageHeader, StatusBadge, SuccessBanner, } from '@/components/admin/AdminUi';
import { formatDateTime } from '@/components/admin/adminFormatters';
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
export function AdminSettingsPage() {
    const { user, updateSession } = useAuth();
    const [serverError, setServerError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [compactSidebar, setCompactSidebar] = useState(() => {
        try {
            return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
        }
        catch {
            return false;
        }
    });
    const form = useForm({
        resolver: zodResolver(passwordSchema),
        defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    });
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
            setSuccessMsg('Your password was updated and your active session token was refreshed.');
        }
        catch (err) {
            setServerError(getApiErrorMessage(err));
        }
    });
    const handlePreferenceChange = (checked) => {
        setCompactSidebar(checked);
        try {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, String(checked));
        }
        catch {
            // Ignore storage errors
        }
    };
    return (<div className="space-y-6">
      <PageHeader title="Settings" description="Review your administrator account profile, change your password securely, and adjust portal preferences."/>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Information */}
        <section className="rounded-2xl border border-[#e0ebe5] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e6f3ec] text-[#0b533b]">
              <User className="h-5 w-5"/>
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0f233a]">Account Information</h3>
              <p className="text-xs text-[#5d7080]">Authenticated profile from CampServe</p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 border-t border-[#eaf1ed] pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#5d7080]">Full Name</dt>
              <dd className="font-semibold text-[#0f233a]">{user?.fullName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5d7080]">University Email</dt>
              <dd className="font-medium text-[#0f233a]">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5d7080]">University ID</dt>
              <dd className="font-medium text-[#0f233a]">{user?.universityId || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5d7080]">Department</dt>
              <dd className="font-medium text-[#0f233a]">{user?.department || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5d7080]">Account Status</dt>
              <dd>{user?.status && <StatusBadge value={user.status}/>}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5d7080]">Last Login</dt>
              <dd className="text-[#0f233a]">{formatDateTime(user?.lastLoginAt)}</dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-[#5d7080]">Assigned Roles</dt>
              <dd className="flex flex-wrap justify-end gap-1.5">
                {user?.roles.map((r) => (<span key={r.code} className="rounded-md bg-[#eef6f1] px-2 py-0.5 text-xs font-semibold text-[#0b533b]">
                    {r.name}
                  </span>))}
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-[#eaf1ed] pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5d7080]">
              Workspace Preferences
            </h4>
            <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dce8e1] bg-[#f8fbf9] px-4 py-3 text-sm">
              <span className="font-medium text-[#0f233a]">
                Default sidebar to compact icon rail on desktop
              </span>
              <input type="checkbox" checked={compactSidebar} onChange={(e) => handlePreferenceChange(e.target.checked)} className="accent-[#0b533b]"/>
            </label>
          </div>
        </section>

        {/* Change Password */}
        <section className="rounded-2xl border border-[#e0ebe5] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e6f3ec] text-[#0b533b]">
              <KeyRound className="h-5 w-5"/>
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0f233a]">Change Password</h3>
              <p className="text-xs text-[#5d7080]">
                Updating your password revokes older bearer tokens automatically
              </p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-5 space-y-4 border-t border-[#eaf1ed] pt-4" noValidate>
            <div>
              <label htmlFor="current-password" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Current Password
              </label>
              <input id="current-password" type="password" autoComplete="current-password" {...form.register('currentPassword')} className="h-11 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {form.formState.errors.currentPassword && (<p className="mt-1 text-xs text-red-600">
                  {form.formState.errors.currentPassword.message}
                </p>)}
            </div>

            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                New Password
              </label>
              <input id="new-password" type="password" autoComplete="new-password" {...form.register('newPassword')} className="h-11 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {form.formState.errors.newPassword && (<p className="mt-1 text-xs text-red-600">
                  {form.formState.errors.newPassword.message}
                </p>)}
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Confirm New Password
              </label>
              <input id="confirm-password" type="password" autoComplete="new-password" {...form.register('confirmPassword')} className="h-11 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
              {form.formState.errors.confirmPassword && (<p className="mt-1 text-xs text-red-600">
                  {form.formState.errors.confirmPassword.message}
                </p>)}
            </div>

            {serverError && <ErrorAlert message={serverError}/>}
            {successMsg && (<SuccessBanner message={successMsg} onDismiss={() => setSuccessMsg('')}/>)}

            <button type="submit" disabled={form.formState.isSubmitting} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#08422f] disabled:opacity-60">
              <ShieldCheck className="h-4 w-4"/>
              {form.formState.isSubmitting ? 'Updating Password…' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </div>);
}
