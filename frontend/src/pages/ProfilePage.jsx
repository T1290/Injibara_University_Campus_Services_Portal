import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { api, getApiErrorMessage } from '@/services/api';
import PageHeader from '@/components/ui/PageHeader';
import BackToWorkspaceButton from '@/components/ui/BackToWorkspaceButton';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/FormField';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(72),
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
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from your current one',
  });

function DetailRow({ label, value, mono = false }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd
        className={`min-w-0 break-words text-sm font-medium text-slate-900 ${
          mono ? 'font-mono text-xs tabular-nums' : ''
        }`}
      >
        {value || 'Not recorded'}
      </dd>
    </div>
  );
}

export function ProfilePage() {
  const { user, updateSession } = useAuth();
  const [success, setSuccess] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(passwordSchema) });

  const clearFeedback = () => {
    if (serverError) setServerError('');
    if (success) setSuccess('');
  };

  const currentPasswordField = register('currentPassword', { onChange: clearFeedback });
  const newPasswordField = register('newPassword', { onChange: clearFeedback });
  const confirmPasswordField = register('confirmPassword', { onChange: clearFeedback });

  const onSubmit = handleSubmit(async (values) => {
    setServerError('');
    setSuccess('');
    try {
      const response = await api.post('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      const payload = response?.data?.data;
      if (payload?.token) {
        updateSession(payload.token, payload.user);
      }
      reset();
      setSuccess('Password changed. Other active sessions have been signed out.');
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <BackToWorkspaceButton className="mb-5" />

        <PageHeader
          eyebrow="My account"
          title="Profile and security"
          description="Your account details are managed by the university. You can review them here and change your own password."
        />

        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.15fr]">
          <Card className="surface-card">
            <CardHeader
              title="Account details"
              icon={UserRound}
              description="Read-only information from your authenticated session."
            />
            <CardBody>
              <dl className="divide-y divide-slate-100">
                <DetailRow label="Full name" value={user?.fullName} />
                <DetailRow label="University email" value={user?.email} />
                <DetailRow label="University ID" value={user?.universityId} mono />
                <DetailRow label="Department" value={user?.department} />
                <DetailRow label="Account status" value={user?.status} />
              </dl>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Roles
                </span>
                {(user?.roles || []).map((role) => (
                  <Badge key={role.code} tone="green">
                    {role.name}
                  </Badge>
                ))}
                {!user?.roles?.length ? (
                  <span className="text-sm text-slate-500">No active role</span>
                ) : null}
              </div>
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-inu-600"
                  aria-hidden="true"
                />
                Profile editing, contact-detail changes and role management are performed by
                the system administrator through the backend administration module.
              </p>
            </CardBody>
          </Card>

          <Card id="account-settings" className="surface-card scroll-mt-24">
            <CardHeader
              title="Change password"
              icon={KeyRound}
              description="Use at least 8 characters with a letter and a number."
            />
            <CardBody>
              <form onSubmit={onSubmit} className="space-y-4" noValidate>
                {serverError ? (
                  <div className="inu-notif-enter">
                    <Alert
                      type="error"
                      title="Password not changed"
                      onDismiss={() => setServerError('')}
                    >
                      {serverError}
                    </Alert>
                  </div>
                ) : null}
                {success ? (
                  <div className="inu-notif-enter">
                    <Alert type="success" title="Password updated">
                      {success}
                    </Alert>
                  </div>
                ) : null}

                <Field
                  label="Current password"
                  htmlFor="currentPassword"
                  required
                  error={errors.currentPassword?.message}
                >
                  <Input
                    id="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    invalid={Boolean(errors.currentPassword)}
                    {...currentPasswordField}
                  />
                </Field>
                <Field
                  label="New password"
                  htmlFor="newPassword"
                  required
                  error={errors.newPassword?.message}
                >
                  <Input
                    id="newPassword"
                    type="password"
                    autoComplete="new-password"
                    invalid={Boolean(errors.newPassword)}
                    {...newPasswordField}
                  />
                </Field>
                <Field
                  label="Confirm new password"
                  htmlFor="confirmPassword"
                  required
                  error={errors.confirmPassword?.message}
                >
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    invalid={Boolean(errors.confirmPassword)}
                    {...confirmPasswordField}
                  />
                </Field>

                <Button
                  type="submit"
                  loading={isSubmitting}
                  className="btn-press w-full sm:w-auto"
                >
                  Update password
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}