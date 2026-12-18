import { useCallback, useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Globe, Megaphone, Pencil, Plus } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PaginationControls,
  StatusBadge,
  SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime } from '@/components/admin/adminFormatters';

const noticeSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(200),
  description: z.string().trim().min(5, 'Announcement text is required').max(4000),
  expiresAt: z.string().optional(),
  publishNow: z.boolean(),
});

export function AdminAnnouncementsPage() {
  const titleId = useId();
  const descriptionId = useId();
  const expiresAtId = useId();
  const publishNowId = useId();

  const [notices, setNotices] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [publishTarget, setPublishTarget] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const form = useForm({
    resolver: zodResolver(noticeSchema),
    defaultValues: { title: '', description: '', expiresAt: '', publishNow: false },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { items, pagination: meta } = await adminApi.listNotices({ page, pageSize: 20 });
      setNotices(items);
      setPagination(meta);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    let current = true;
    adminApi
      .listNotices({ page, pageSize: 20 })
      .then(({ items, pagination: meta }) => {
        if (current) {
          setNotices(items);
          setPagination(meta);
        }
      })
      .catch((err) => {
        if (current) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [page]);

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    const initialUpdate = window.setTimeout(updateTime, 0);
    const interval = window.setInterval(updateTime, 60_000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, []);

  const openCreate = () => {
    setFormError('');
    setEditing(null);
    form.reset({ title: '', description: '', expiresAt: '', publishNow: false });
    setModalMode('create');
  };

  const openEdit = (notice) => {
    setFormError('');
    setEditing(notice);
    form.reset({
      title: notice.title,
      description: notice.description,
      expiresAt: notice.expiresAt ? notice.expiresAt.slice(0, 16) : '',
      publishNow: notice.isPublished,
    });
    setModalMode('edit');
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError('');
    try {
      const isoExpires = values.expiresAt ? new Date(values.expiresAt).toISOString() : null;
      if (modalMode === 'create') {
        const created = await adminApi.createNotice({
          title: values.title,
          description: values.description,
          expiresAt: isoExpires,
        });
        if (values.publishNow && created?.id) {
          await adminApi.publishNotice(created.id, true);
        }
        setBanner(`Announcement "${values.title}" created.`);
      } else if (editing) {
        await adminApi.updateNotice(editing.id, {
          title: values.title,
          description: values.description,
          expiresAt: isoExpires,
        });
        setBanner(`Announcement "${values.title}" updated.`);
      }
      setModalMode(null);
      await load();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  });

  const confirmPublish = async () => {
    if (!publishTarget) return;
    setPublishing(true);
    setError('');
    try {
      const nextState = !publishTarget.isPublished;
      await adminApi.publishNotice(publishTarget.id, nextState);
      setBanner(`Announcement "${publishTarget.title}" ${nextState ? 'published' : 'unpublished'}.`);
      setPublishTarget(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
      setPublishTarget(null);
    } finally {
      setPublishing(false);
    }
  };

  const titleError = form.formState.errors.title;
  const descriptionError = form.formState.errors.description;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Draft, publish, and schedule official campus service notices."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition-colors duration-150 hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] motion-reduce:transition-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Announcement
          </button>
        }
      />

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')} />}
      {error && <ErrorAlert message={error} />}

      {loading && notices.length === 0 ? (
        <LoadingState label="Loading campus announcements…" />
      ) : notices.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6" />}
          title="No announcements published"
          description="Create service notices to inform students and staff about planned maintenance or campus service updates."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#08422f] motion-reduce:transition-none"
            >
              Create First Announcement
            </button>
          }
        />
      ) : (
        <section className="space-y-4">
          {notices.map((notice) => {
            const isExpired = notice.expiresAt && new Date(notice.expiresAt).getTime() < currentTime;
            const badgeStatus = isExpired
              ? 'EXPIRED'
              : notice.isPublished
                ? 'PUBLISHED'
                : 'DRAFT';
            return (
              <article
                key={notice.id}
                className="rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-[#cfe0d7] hover:shadow-sm motion-reduce:transition-none"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#0f233a]">{notice.title}</h3>
                      <StatusBadge value={badgeStatus} />
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-[#3e5263]">
                      {notice.description}
                    </p>
                    <p className="text-xs text-[#5d7080]">
                      Created by {notice.createdBy.fullName} · {formatDateTime(notice.createdAt)}
                      {notice.publishedAt ? ` · Published ${formatDateTime(notice.publishedAt)}` : ''}
                      {notice.expiresAt ? ` · Expires ${formatDateTime(notice.expiresAt)}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(notice)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce8e1] px-3 py-1.5 text-xs font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishTarget(notice)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors duration-150 motion-reduce:transition-none ${
                        notice.isPublished
                          ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'bg-[#0b533b] text-white hover:bg-[#08422f]'
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      {notice.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {pagination && pagination.totalPages > 1 && (
        <PaginationControls
          pagination={pagination}
          onPageChange={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }}
        />
      )}

      <Modal
        open={modalMode !== null}
        title={modalMode === 'create' ? 'New Service Announcement' : 'Edit Service Announcement'}
        onClose={() => setModalMode(null)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor={titleId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Title *
            </label>
            <input
              id={titleId}
              {...form.register('title')}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={titleError ? `${titleId}-error` : undefined}
              placeholder="Scheduled Campus Power Maintenance"
              className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
            />
            {titleError && (
              <p id={`${titleId}-error`} role="alert" className="mt-1 text-xs text-red-600">
                {titleError.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={descriptionId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Announcement Details *
            </label>
            <textarea
              id={descriptionId}
              rows={5}
              {...form.register('description')}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={descriptionError ? `${descriptionId}-error` : undefined}
              placeholder="Provide clear details, affected blocks, and expected timeframe…"
              className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
            />
            {descriptionError && (
              <p id={`${descriptionId}-error`} role="alert" className="mt-1 text-xs text-red-600">
                {descriptionError.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={expiresAtId} className="mb-1.5 block text-xs font-semibold text-[#0f233a]">
              Expiration Date & Time (optional)
            </label>
            <input
              id={expiresAtId}
              type="datetime-local"
              {...form.register('expiresAt')}
              className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] motion-reduce:transition-none"
            />
          </div>

          {modalMode === 'create' && (
            <label
              htmlFor={publishNowId}
              className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0f233a]"
            >
              <input
                id={publishNowId}
                type="checkbox"
                {...form.register('publishNow')}
                className="accent-[#0b533b]"
              />
              Publish immediately upon creation
            </label>
          )}

          {formError && <ErrorAlert message={formError} />}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-[#0b533b] px-4 py-2 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#08422f] disabled:opacity-60 motion-reduce:transition-none"
            >
              {form.formState.isSubmitting ? 'Saving…' : 'Save Announcement'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(publishTarget)}
        title={publishTarget?.isPublished ? 'Unpublish Announcement' : 'Publish Announcement'}
        description={
          publishTarget?.isPublished
            ? `Unpublishing "${publishTarget.title}" will hide it from the campus portal.`
            : `Publishing "${publishTarget?.title}" makes it visible across the campus portal.`
        }
        confirmLabel={publishTarget?.isPublished ? 'Unpublish' : 'Publish'}
        loading={publishing}
        onConfirm={() => void confirmPublish()}
        onCancel={() => setPublishTarget(null)}
      />
    </div>
  );
}