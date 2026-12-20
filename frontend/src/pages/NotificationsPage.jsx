import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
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
  const loadSeqRef = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    try {
      const response = await api.get('/notifications', {
        params: { page, limit: PAGE_SIZE },
      });
      if (seq !== loadSeqRef.current) return;
      const data = response.data.data ?? {};
      setItems(Array.isArray(data.items) ? data.items : []);
      setUnreadCount(data.unreadCount ?? 0);
      setPagination(data.pagination ?? null);
      setError('');
    } catch (loadError) {
      if (seq !== loadSeqRef.current) return;
      setError(getApiErrorMessage(loadError));
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [page]);

  useEffect(() => {
    let current = true;
    const seq = ++loadSeqRef.current;

    api
      .get('/notifications', { params: { page, limit: PAGE_SIZE } })
      .then((response) => {
        if (!current || seq !== loadSeqRef.current) return;
        const data = response.data.data ?? {};
        setItems(Array.isArray(data.items) ? data.items : []);
        setUnreadCount(data.unreadCount ?? 0);
        setPagination(data.pagination ?? null);
        setError('');
      })
      .catch((loadError) => {
        if (!current || seq !== loadSeqRef.current) return;
        setError(getApiErrorMessage(loadError));
      })
      .finally(() => {
        if (current && seq === loadSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      current = false;
      loadSeqRef.current += 1;
    };
  }, [page]);

  const markRead = async (notification) => {
    if (notification.isRead) return;
    setBusy(true);
    try {
      await api.patch(`/notifications/${notification.id}/read`);
      setItems((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, isRead: true } : item,
        ),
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

  const goToPage = (nextPage) => {
    setLoading(true);
    setPage(nextPage);
  };

  return (
    <div>
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="In-app updates"
          title="Notifications"
          description="Assignments, status changes and clarification updates for your account."
          actions={
            <>
              <Button
                variant="banner"
                size="sm"
                icon={RefreshCw}
                className="btn-press"
                onClick={() => {
                  setLoading(true);
                  void load();
                }}
                disabled={loading || busy}
              >
                Refresh
              </Button>
              <Button
                variant="gold"
                size="sm"
                icon={CheckCheck}
                className="btn-press"
                onClick={() => void markAllRead()}
                disabled={busy || unreadCount === 0}
              >
                Mark all read
              </Button>
            </>
          }
        />

        {error ? (
          <div className="inu-notif-enter mt-5">
            <Alert
              type="error"
              title="Could not update notifications"
              onDismiss={() => setError('')}
            >
              {error}
            </Alert>
          </div>
        ) : null}

        <Card className="mt-5 overflow-hidden">
          {loading && items.length > 0 && (
            <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
          )}
          <CardHeader
            title="Your notifications"
            icon={Bell}
            description={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            actions={
              <Badge
                tone={unreadCount > 0 ? 'amber' : 'green'}
                className="tabular-nums"
              >
                {unreadCount > 0 ? `${unreadCount} unread` : 'No unread'}
              </Badge>
            }
          />
          {loading && items.length === 0 ? (
            <LoadingState label="Loading notifications..." />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications yet"
              description="Updates about your requests will appear here."
            />
          ) : (
            <ul
              className={`divide-y divide-slate-100 transition-opacity duration-150 ${
                loading ? 'opacity-70' : 'opacity-100'
              }`}
            >
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`inu-notif-enter flex flex-col gap-2 px-5 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                    item.isRead ? 'hover:bg-slate-50/70' : 'bg-inu-50/40 hover:bg-inu-50/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{item.title}</p>
                      {!item.isRead ? (
                        <Badge tone="amber" dot>
                          Unread
                        </Badge>
                      ) : (
                        <Badge tone="slate">Read</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {item.message}
                    </p>
                    <p className="mt-1 text-xs text-slate-400 tabular-nums">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  {!item.isRead ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="btn-press shrink-0"
                      onClick={() => void markRead(item)}
                      disabled={busy}
                    >
                      Mark read
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {totalPages > 1 ? (
            <CardBody className="flex items-center justify-between border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                className="btn-press"
                onClick={() => goToPage(Math.max(1, page - 1))}
                disabled={page <= 1 || loading}
              >
                Previous
              </Button>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                className="btn-press"
                onClick={() => goToPage(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages || loading}
              >
                Next
              </Button>
            </CardBody>
          ) : null}
        </Card>
      </div>
    </div>
  );
}