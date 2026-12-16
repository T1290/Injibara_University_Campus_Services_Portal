import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { api, getApiErrorMessage } from '@/services/api';
import { formatDateTime } from '@/components/admin/adminFormatters';
import PageHeader from '@/components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Alert from '@/components/ui/Alert';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await api.get('/notifications', { params: { page, limit: PAGE_SIZE } });
      const data = response.data.data ?? {};
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      setPagination(data.pagination ?? null);
      setError('');
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    // Async data fetch: state is updated only after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const markRead = async (notification) => {
    if (notification.isRead) return;
    setBusy(true);
    try {
      await api.patch(`/notifications/${notification.id}/read`);
      setItems((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (markError) {
      setError(getApiErrorMessage(markError));
    } finally {
      setBusy(false);
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/notifications/read-all');
      await load();
    } catch (markError) {
      setError(getApiErrorMessage(markError));
    } finally {
      setBusy(false);
    }
  };

  const totalPages = pagination?.totalPages ?? 1;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/workspace"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-inu-700 hover:text-inu-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to workspace
        </Link>

        <PageHeader
          eyebrow="In-app updates"
          title="Notifications"
          description="Assignments, status changes and clarification updates for your account."
          actions={
            <>
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => { setLoading(true); void load(); }} disabled={loading || busy}>
                Refresh
              </Button>
              <Button size="sm" icon={CheckCheck} onClick={() => void markAllRead()} disabled={busy || unreadCount === 0}>
                Mark all read
              </Button>
            </>
          }
        />

        {error ? <Alert type="error" title="Could not update notifications" className="mt-5" onDismiss={() => setError('')}>{error}</Alert> : null}

        <Card className="mt-5 overflow-hidden">
          <CardHeader
            title="Your notifications"
            icon={Bell}
            description={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            actions={<Badge tone={unreadCount > 0 ? 'amber' : 'green'}>{unreadCount > 0 ? `${unreadCount} unread` : 'No unread'}</Badge>}
          />
          {loading ? (
            <LoadingState label="Loading notifications..." />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications yet"
              description="Updates about your requests will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className={`flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between ${item.isRead ? '' : 'bg-inu-50/40'}`}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{item.title}</p>
                      {!item.isRead ? <Badge tone="amber" dot>Unread</Badge> : <Badge tone="slate">Read</Badge>}
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{item.message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(item.createdAt)}</p>
                  </div>
                  {!item.isRead ? (
                    <Button variant="secondary" size="sm" onClick={() => void markRead(item)} disabled={busy}>
                      Mark read
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {totalPages > 1 ? (
            <CardBody className="flex items-center justify-between border-t border-slate-100">
              <Button variant="secondary" size="sm" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading}>
                Previous
              </Button>
              <span className="text-xs font-semibold text-slate-500">
                Page {page} of {totalPages}
              </span>
              <Button variant="secondary" size="sm" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading}>
                Next
              </Button>
            </CardBody>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
