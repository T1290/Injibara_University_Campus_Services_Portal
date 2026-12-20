import { useCallback, useEffect, useState } from 'react';
import { Megaphone, RefreshCw } from 'lucide-react';
import { noticeApi } from '@/services/noticeApi';
import { normalizeActiveNotices } from '@/utils/notificationHelpers';
import { formatDateTime } from '@/components/admin/adminFormatters';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import LoadingState from '@/components/ui/LoadingState';

function formatNoticeSchedule(notice) {
  const parts = [];
  if (notice.publishedAt) parts.push(`Published ${formatDateTime(notice.publishedAt)}`);
  if (notice.expiresAt) parts.push(`Expires ${formatDateTime(notice.expiresAt)}`);
  return parts.join(' · ');
}

/** Active campus announcements from GET /api/v1/notices. */
export default function ActiveNotices({ className = '' }) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotices = useCallback(async (isCancelled = () => false) => {
    try {
      const list = await noticeApi.listActive();
      if (!isCancelled()) {
        setNotices(normalizeActiveNotices(list));
      }
    } catch {
      if (!isCancelled()) {
        setError('Could not load campus notices.');
      }
    } finally {
      if (!isCancelled()) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    noticeApi
      .listActive()
      .then((list) => {
        if (!cancelled) setNotices(normalizeActiveNotices(list));
      })
      .catch(() => {
        if (!cancelled) setError('Could not load campus notices.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Card className={className}>
      <CardHeader
        title="Campus service notices"
        icon={Megaphone}
        description="Active announcements from the campus services office."
      />
      <CardBody>
        {loading ? (
          <LoadingState label="Loading notices..." />
        ) : error ? (
          <div role="alert" className="space-y-2.5">
            <p className="text-sm text-rose-600">{error}</p>
            <button
              type="button"
              onClick={() => void loadNotices()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 motion-reduce:transition-none"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : notices.length === 0 ? (
          <p className="text-sm text-slate-500">No active notices.</p>
        ) : (
          <ul className="space-y-2">
            {notices.map((notice) => {
              const schedule = formatNoticeSchedule(notice);
              return (
                <li
                  key={notice.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 transition-colors hover:border-slate-300 motion-reduce:transition-none"
                >
                  <p className="text-sm font-bold text-slate-900">{notice.title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-slate-600">
                    {notice.description}
                  </p>
                  {schedule ? (
                    <p className="mt-1.5 text-[11px] text-slate-400">{schedule}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
