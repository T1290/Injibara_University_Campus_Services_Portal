import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BadgeCheck,
  CalendarDays,
  Camera,
  IdCard,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { getApiErrorMessage } from '@/services/api';
import { userApi } from '@/services/userApi';
import { formatDateTime, formatDisplayName, initials } from '@/utils/format';
import PageHeader from '@/components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/FormField';
import Modal from '@/components/ui/Modal';
import LoadingState from '@/components/ui/LoadingState';

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

const editSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  phoneNumber: z.string().trim().max(30).optional(),
  email: z.string().trim().email('Enter a valid email address').max(255),
});

function InfoRow({ label, value, mono = false }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`min-w-0 break-words text-sm font-medium text-slate-900 ${mono ? 'font-mono text-xs tabular-nums' : ''}`}>
        {value || 'Not provided'}
      </dd>
    </div>
  );
}

export function ProfilePage() {
  const { user, updateSession } = useAuth();
  // Only the System Administrator may edit their own email address.
  const canEditEmail = (user?.roles ?? []).some((role) => role.code === 'SYSTEM_ADMIN');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editError, setEditError] = useState('');
  const [emailEditOpen, setEmailEditOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);

  const editForm = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: { fullName: '', phoneNumber: '' },
  });

  useEffect(() => {
    let current = true;
    userApi
      .getProfile()
      .then((data) => {
        if (current) setProfile(data);
      })
      .catch((reason) => {
        if (current) setError(getApiErrorMessage(reason));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, []);

  // The avatar endpoint is authenticated, so it is fetched as a blob.
  useEffect(() => {
    if (!profile?.hasAvatar) return undefined;
    let objectUrl = '';
    let cancelled = false;
    userApi
      .fetchAvatarBlob()
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setAvatarUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setAvatarUrl('');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [profile?.hasAvatar, profile?.avatarUpdatedAt]);

  const openEdit = () => {
    setEditError('');
    editForm.reset({
      fullName: profile?.fullName ?? '',
      phoneNumber: profile?.phoneNumber ?? '',
      email: profile?.email ?? '',
    });
    setEditOpen(true);
  };

  const onEditSubmit = editForm.handleSubmit(async (values) => {
    setEditError('');
    try {
      const updated = await userApi.updateProfile({
        fullName: values.fullName,
        phoneNumber: values.phoneNumber?.trim() ? values.phoneNumber.trim() : null,
        ...(canEditEmail && values.email.trim() !== profile?.email
          ? { email: values.email.trim() }
          : {}),
      });
      setProfile(updated);
      updateSession(undefined, {
        ...user,
        fullName: updated.fullName,
        phoneNumber: updated.phoneNumber,
        email: updated.email,
      });
      setEditOpen(false);
      setBanner('Your profile has been updated.');
    } catch (reason) {
      setEditError(getApiErrorMessage(reason));
    }
  });

  const openEmailEditor = () => {
    setEmailError('');
    setEmailDraft(profile?.email ?? '');
    setEmailEditOpen(true);
  };

  const cancelEmailEditor = () => {
    setEmailEditOpen(false);
    setEmailError('');
    setEmailDraft(profile?.email ?? '');
  };

  const saveEmail = async (event) => {
    event.preventDefault();
    if (!canEditEmail || emailSaving) return;

    const next = emailDraft.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (next === profile?.email) {
      setEmailError('That is already your current email address.');
      return;
    }

    setEmailSaving(true);
    setEmailError('');
    try {
      const updated = await userApi.updateProfile({ email: next });
      setProfile(updated);
      updateSession(undefined, { ...user, email: updated.email });
      setEmailEditOpen(false);
      setBanner('Your email address has been updated.');
    } catch (reason) {
      setEmailError(getApiErrorMessage(reason));
    } finally {
      setEmailSaving(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarError('');
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setAvatarError('The image must be 5 MB or smaller.');
      return;
    }

    setAvatarBusy(true);
    try {
      const updated = await userApi.uploadAvatar(file);
      setProfile(updated);
      updateSession(undefined, {
        ...user,
        hasAvatar: updated.hasAvatar,
        avatarUpdatedAt: updated.avatarUpdatedAt,
      });
      setBanner('Your profile photo has been updated.');
    } catch (reason) {
      setAvatarError(getApiErrorMessage(reason));
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarError('');
    setAvatarBusy(true);
    try {
      const updated = await userApi.removeAvatar();
      setProfile(updated);
      setAvatarUrl('');
      updateSession(undefined, { ...user, hasAvatar: false, avatarUpdatedAt: null });
      setBanner('Your profile photo has been removed.');
    } catch (reason) {
      setAvatarError(getApiErrorMessage(reason));
    } finally {
      setAvatarBusy(false);
    }
  };

  if (loading) {
    return (
      <div>
        <LoadingState label="Loading your profile..." />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div>
        <Alert type="error" title="Profile unavailable">
          {error || 'Your profile could not be loaded.'}
        </Alert>
      </div>
    );
  }

  const showingAvatar = profile.hasAvatar && avatarUrl;

  return (
    <div>
      <PageHeader
        eyebrow="My account"
        title="Profile"
        description="Your CampServe identity, institutional information and permitted personal details."
      />

      {banner && (
        <div className="mt-5">
          <Alert type="success" title="Saved" onDismiss={() => setBanner('')}>
            {banner}
          </Alert>
        </div>
      )}

      {/* Identity header */}
      <section className="surface-card mt-5 flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <div className="relative shrink-0">
          {showingAvatar ? (
            <img
              src={avatarUrl}
              alt={`${formatDisplayName(profile.fullName)} profile photo`}
              className="h-20 w-20 rounded-2xl object-cover ring-4 ring-[#eef6f1]"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#0b533b] text-2xl font-bold text-white ring-4 ring-[#eef6f1]"
            >
              {initials(profile.fullName)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold text-[#0f233a]">
            {formatDisplayName(profile.fullName)}
          </h2>
          <p className="mt-0.5 truncate text-sm text-[#5d7080]">{profile.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {profile.roles.map((role) => (
              <Badge key={role.code} tone="green">
                {role.name}
              </Badge>
            ))}
            <Badge tone={profile.status === 'ACTIVE' ? 'green' : 'amber'}>{profile.status}</Badge>
            <Badge tone={profile.isEmailVerified ? 'green' : 'amber'}>
              {profile.isEmailVerified ? 'Email verified' : 'Email not verified'}
            </Badge>
          </div>
        </div>
        <Button type="button" variant="secondary" onClick={openEdit} className="shrink-0">
          <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Edit Profile
        </Button>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* Personal information */}
        <Card className="surface-card">
          <CardHeader
            title="Personal information"
            icon={UserRound}
            description="Details you may manage yourself."
          />
          <CardBody>
            <dl className="divide-y divide-slate-100">
              <InfoRow label="Full name" value={formatDisplayName(profile.fullName)} />
              <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  University email
                </dt>
                <dd className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                  <span className="break-all">{profile.email}</span>
                  {canEditEmail && !emailEditOpen && (
                    <button
                      type="button"
                      onClick={openEmailEditor}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d6e0e6] px-2 py-1 text-[11px] font-bold text-[#0b533b] transition hover:bg-[#f4f8f6]"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      Edit Email
                    </button>
                  )}
                </dd>
              </div>
              <InfoRow label="Phone number" value={profile.phoneNumber} />
            </dl>

            {canEditEmail && emailEditOpen && (
              <form
                onSubmit={(event) => void saveEmail(event)}
                className="mt-3 rounded-xl border border-[#d6e0e6] bg-[#f8fbf9] p-3"
                noValidate
              >
                <label htmlFor="inline-email" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
                  New university email
                </label>
                <Input
                  id="inline-email"
                  type="email"
                  value={emailDraft}
                  onChange={(event) => {
                    setEmailDraft(event.target.value);
                    setEmailError('');
                  }}
                  invalid={Boolean(emailError)}
                  autoFocus
                />
                {emailError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                    {emailError}
                  </p>
                )}
                <div className="mt-2 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={cancelEmailEditor}
                    disabled={emailSaving}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={emailSaving}>
                    Save
                  </Button>
                </div>
              </form>
            )}

            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
              {canEditEmail
                ? 'As System Administrator you may update your own email address. It is used for signing in and for password recovery.'
                : 'Email address changes are handled by the university system administrator to keep your institutional identity verified.'}
            </p>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Profile photo
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#d6e0e6] bg-white px-3 py-2 text-xs font-semibold text-[#0f233a] transition hover:bg-slate-50">
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  {avatarBusy ? 'Uploading…' : profile.hasAvatar ? 'Replace photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={avatarBusy}
                    onChange={(event) => void handleAvatarChange(event)}
                  />
                </label>
                {profile.hasAvatar && (
                  <button
                    type="button"
                    onClick={() => void handleAvatarRemove()}
                    disabled={avatarBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove photo
                  </button>
                )}
                {avatarBusy && <Loader2 className="h-4 w-4 animate-spin text-[#0b533b]" aria-hidden="true" />}
              </div>
              <p className="mt-1.5 text-xs text-[#64748B]">JPG, PNG or WebP, up to 5 MB.</p>
              {avatarError && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {avatarError}
                </p>
              )}
            </div>
          </CardBody>
        </Card>

        {/* University information */}
        <Card className="surface-card">
          <CardHeader
            title="University information"
            icon={IdCard}
            description="Institutional records managed by the university."
          />
          <CardBody>
            <dl className="divide-y divide-slate-100">
              <InfoRow label="Official university ID" value={profile.universityId} mono />
              <InfoRow label="Department / unit" value={profile.department} />
              <InfoRow
                label="Assigned role(s)"
                value={profile.roles.map((role) => role.name).join(', ')}
              />
            </dl>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
              Programme, year of study, position and similar academic or employment records are
              maintained by the university's own information systems and are not stored in
              CampServe.
            </p>
          </CardBody>
        </Card>

        {/* Account information */}
        <Card className="surface-card">
          <CardHeader
            title="Account information"
            icon={BadgeCheck}
            description="Read-only details about your CampServe account."
          />
          <CardBody>
            <dl className="divide-y divide-slate-100">
              <InfoRow label="Account status" value={profile.status} />
              <InfoRow
                label="Email verification"
                value={profile.isEmailVerified ? 'Verified' : 'Not verified'}
              />
              <InfoRow label="Account created" value={formatDateTime(profile.createdAt)} />
              <InfoRow label="Last login" value={formatDateTime(profile.lastLoginAt)} />
              <InfoRow
                label="Password last changed"
                value={formatDateTime(profile.passwordChangedAt)}
              />
            </dl>
          </CardBody>
        </Card>

        {/* Security shortcut */}
        <Card className="surface-card">
          <CardHeader
            title="Security"
            icon={KeyRound}
            description="Password and session management live in Settings."
          />
          <CardBody>
            <p className="text-sm leading-6 text-slate-600">
              Change your password, review notification preferences, and configure your
              workspace from the Settings page.
            </p>
            <Link
              to="/settings"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#08422f]"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Open Settings
            </Link>
          </CardBody>
        </Card>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit profile"
        description="Update the personal details you are allowed to change."
        size="md"
      >
        <form onSubmit={onEditSubmit} className="space-y-4" noValidate>
          <Field
            label="Full name"
            htmlFor="edit-full-name"
            required
            error={editForm.formState.errors.fullName?.message}
          >
            <Input
              id="edit-full-name"
              invalid={Boolean(editForm.formState.errors.fullName)}
              {...editForm.register('fullName')}
            />
          </Field>

          <Field
            label="Phone number"
            htmlFor="edit-phone"
            hint="Optional. Include the country code, e.g. +251…"
            error={editForm.formState.errors.phoneNumber?.message}
          >
            <Input
              id="edit-phone"
              invalid={Boolean(editForm.formState.errors.phoneNumber)}
              {...editForm.register('phoneNumber')}
            />
          </Field>

          <Field
            label="University email"
            htmlFor="edit-email"
            hint={
              canEditEmail
                ? 'You may update your own administrator email address.'
                : 'Managed by the administrator.'
            }
            error={editForm.formState.errors.email?.message}
          >
            {canEditEmail ? (
              <Input
                id="edit-email"
                type="email"
                invalid={Boolean(editForm.formState.errors.email)}
                {...editForm.register('email')}
              />
            ) : (
              <Input id="edit-email" value={profile.email} readOnly disabled />
            )}
          </Field>

          {editError && <Alert type="error" title="Could not save">{editError}</Alert>}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={editForm.formState.isSubmitting}>
              Save changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
