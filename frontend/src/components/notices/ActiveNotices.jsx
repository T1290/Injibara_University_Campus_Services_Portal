import { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { noticeApi } from '@/services/noticeApi';
import { normalizeActiveNotices } from '@/utils/notificationHelpers';
import { formatDateTime } from '@/components/admin/adminFormatters';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import LoadingState from '@/components/ui/LoadingState';

/** Active campus announcements from GET /api/v1/notices. */
export default function ActiveNotices({ className = '' }) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    noticeApi
      .listActive()
      .then((list) => {
        if (active) setNotices(normalizeActiveNotices(list));
      })
      .catch(() => {
        if (active) setError('Could not load campus notices.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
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
          <p className="text-sm text-rose-600">{error}</p>
        ) : notices.length === 0 ? (
          <p className="text-sm text-slate-500">No active notices.</p>
        ) : (
          <ul className="space-y-2">
            {notices.map((notice) => (
              <li key={notice.id} className="rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-bold text-slate-900">{notice.title}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-slate-600">
                  {notice.description}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {notice.publishedAt ? `Published ${formatDateTime(notice.publishedAt)}` : ''}
                  {notice.expiresAt ? ` - Expires ${formatDateTime(notice.expiresAt)}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
