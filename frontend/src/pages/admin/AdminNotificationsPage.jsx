import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, Loader2, Sparkles } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  PageHeader,
  SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';

export function AdminNotificationsPage() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  const fetchNotifications = useCallback(async (onlyUnread, signalState) => {
    try {
      const data = await adminApi.listNotifications({
        unreadOnly: onlyUnread,
        limit: 50,
      });
      if (signalState && !signalState.current) return;
      setItems(Array.isArray(data?.items) ? data.items : []);
      setUnreadCount(typeof data?.unreadCount === 'number' ? data.unreadCount : 0);
    } catch (err) {
      if (signalState && !signalState.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (!signalState || signalState.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let current = true;

    adminApi
      .listNotifications({ unreadOnly, limit: 50 })
      .then((data) => {
        if (!current) return;
        setItems(Array.isArray(data?.items) ? data.items : []);
        setUnreadCount(typeof data?.unreadCount === 'number' ? data.unreadCount : 0);
      })
      .catch((err) => {
        if (!current) return;
        setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [unreadOnly]);

  const toggleUnreadFilter = (nextUnreadOnly) => {
    if (nextUnreadOnly === unreadOnly) return;
    setBanner('');
    setLoading(true);
    setError('');
    setUnreadOnly(nextUnreadOnly);
  };

  const markRead = async (id) => {
    if (pendingIds.has(id)) return;
    setError('');
    setPendingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    try {
      await adminApi.markNotificationRead(id);
      await fetchNotifications(unreadOnly);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const markAll = async () => {
    if (markingAll || unreadCount === 0) return;
    setError('');
    setMarkingAll(true);
    try {
      await adminApi.markAllNotificationsRead();
      setBanner('All notifications marked as read.');
      await fetchNotifications(unreadOnly);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="System notifications delivered to your administrator account."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Notification filter"
              className="inline-flex rounded-xl border border-white/25 bg-white/10 p-1 backdrop-blur-xs"
            >
              <button
                type="button"
                aria-pressed={!unreadOnly}
                onClick={() => toggleUnreadFilter(false)}
                className={`min-h-8 rounded-lg px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] ${
                  !unreadOnly
                    ? 'bg-white text-[#043F30] shadow-xs'
                    : 'text-white/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                type="button"
                aria-pressed={unreadOnly}
                onClick={() => toggleUnreadFilter(true)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] ${
                  unreadOnly
                    ? 'bg-white text-[#043F30] shadow-xs'
                    : 'text-white/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>Unread</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    unreadOnly
                      ? 'bg-[#043F30]/12 text-[#043F30]'
                      : 'bg-[#EAB308]/25 text-[#FDE047]'
                  }`}
                >
                  {unreadCount}
                </span>
              </button>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void markAll()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#EAB308] px-4 py-2 text-xs font-bold text-[#10233F] shadow-sm transition duration-150 hover:-translate-y-0.5 hover:bg-[#F0C22A] active:translate-y-0 active:bg-[#CA8A04] disabled:cursor-not-allowed disabled:opacity-65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
              >
                {markingAll ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCheck className="h-4 w-4" />
                )}
                {markingAll ? 'Marking…' : 'Mark All Read'}
              </button>
            )}
          </div>
        }
      />

      {banner && (
        <div className="inu-notif-enter">
          <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
        </div>
      )}
      {error && (
        <div className="inu-notif-enter">
          <ErrorAlert message={error} />
        </div>
      )}

      {loading && items.length === 0 ? (
        <LoadingState label="Loading notifications…" />
      ) : items.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications"
            description={
              unreadOnly
                ? 'You have no unread notifications.'
                : 'No notifications have been recorded for your account yet.'
            }
          />
        </div>
      ) : (
        <section aria-label="Notification list" className="space-y-3">
          {items.map((item, index) => {
            const isPending = pendingIds.has(item.id);
            const staggerDelay = `${Math.min(index, 8) * 35}ms`;

            return (
              <article
                key={item.id}
                style={{ animationDelay: staggerDelay }}
                className={`inu-notif-enter group relative flex flex-col justify-between gap-4 rounded-2xl border p-5 transition duration-200 sm:flex-row sm:items-center ${
                  item.isRead
                    ? 'border-[#e0ebe5] bg-white shadow-xs hover:border-[#cde0d6] hover:shadow-sm'
                    : 'border-emerald-200/90 bg-gradient-to-r from-[#f2fbf6] via-[#f6fcf8] to-white shadow-sm hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md'
                }`}
              >
                {!item.isRead && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#0b533b]"
                  />
                )}

                <div className="min-w-0 flex-1 pl-1 sm:pl-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#e3f1e9] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#0b533b] uppercase">
                      {!item.isRead && <Sparkles className="h-3 w-3 text-[#0b533b]" />}
                      {formatEnumLabel(item.type)}
                    </span>
                    {!item.isRead && (
                      <span className="inline-flex items-center rounded-full bg-[#0b533b] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Unread
                      </span>
                    )}
                    <time
                      dateTime={item.createdAt}
                      className="text-xs text-[#5d7080] tabular-nums"
                    >
                      {formatDateTime(item.createdAt)}
                    </time>
                  </div>

                  <h3 className="mt-1.5 text-sm font-bold text-[#0f233a]">
                    {item.payload?.url ? (
                      <Link
                        to={item.payload.url}
                        onClick={() => {
                          if (!item.isRead) void markRead(item.id);
                        }}
                        className="hover:text-[#0b533b] hover:underline"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#3e5263]">
                    {item.message}
                  </p>
                </div>

                {!item.isRead && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void markRead(item.id)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-[#0b533b]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#0b533b] transition duration-150 hover:border-[#0b533b]/50 hover:bg-emerald-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b533b]/40 sm:self-center"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    {isPending ? 'Saving…' : 'Mark as read'}
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}