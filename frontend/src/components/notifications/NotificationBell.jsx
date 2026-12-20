import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, X } from 'lucide-react';
import { notificationApi } from '@/services/notificationApi';
import { normalizeNotificationList } from '@/utils/notificationHelpers';
import { formatDateTime } from '@/components/admin/adminFormatters';

/** Self-contained notification bell with unread badge and a keyboard-friendly dropdown. */
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unreadCount: 0, pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const containerRef = useRef(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await notificationApi.list({ page: 1, pageSize: 8 });
      if (mountedRef.current) {
        setData(normalizeNotificationList(response));
      }
    } catch {
      if (mountedRef.current) {
        setError('Could not load notifications.');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    notificationApi
      .list({ page: 1, pageSize: 8 })
      .then((response) => {
        if (mountedRef.current) setData(normalizeNotificationList(response));
      })
      .catch(() => {
        if (mountedRef.current) setError('Could not load notifications.');
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void load();
  };

  const markRead = async (notificationId) => {
    setActionBusy(true);
    try {
      await notificationApi.markRead(notificationId);
      await load();
    } catch {
      if (mountedRef.current) {
        setError('Could not mark this notification as read.');
      }
    } finally {
      if (mountedRef.current) {
        setActionBusy(false);
      }
    }
  };

  const markAllRead = async () => {
    setActionBusy(true);
    try {
      await notificationApi.markAllRead();
      await load();
    } catch {
      if (mountedRef.current) {
        setError('Could not mark all notifications as read.');
      }
    } finally {
      if (mountedRef.current) {
        setActionBusy(false);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={
          data.unreadCount > 0
            ? `Notifications, ${data.unreadCount} unread`
            : 'Notifications'
        }
        className="relative rounded-xl p-2.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-inu-700 motion-reduce:transition-none"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {data.unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {data.unreadCount > 99 ? '99+' : data.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[85vw] rounded-2xl border border-slate-200 bg-white p-3 shadow-lift"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <p className="text-sm font-bold text-slate-900">Notifications</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void markAllRead()}
                disabled={data.unreadCount === 0 || actionBusy}
                aria-label="Mark all notifications read"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 disabled:opacity-40 motion-reduce:transition-none"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 motion-reduce:transition-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {loading ? (
            <p className="p-4 text-center text-xs text-slate-500">Loading...</p>
          ) : (
            <>
              {error ? (
                <p
                  role="alert"
                  className="mb-2 rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] font-medium text-rose-700"
                >
                  {error}
                </p>
              ) : null}
              {data.items.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No notifications yet.</p>
              ) : (
                <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {data.items.map((item) => (
                    <li
                      key={item.id}
                      className={`flex gap-2 px-1.5 py-2.5 ${item.isRead ? '' : 'bg-inu-50/40'}`}
                    >
                      <div className="min-w-0 flex-1">
                        {item.payload?.url ? (
                          <Link
                            to={item.payload.url}
                            onClick={() => {
                              setOpen(false);
                              if (!item.isRead) void markRead(item.id);
                            }}
                            className="block truncate text-xs font-bold text-slate-800 hover:text-inu-700 hover:underline"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <p className="truncate text-xs font-bold text-slate-800">{item.title}</p>
                        )}
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.message}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {formatDateTime(item.createdAt)}
                        </p>
                      </div>
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => void markRead(item.id)}
                          disabled={actionBusy}
                          className="self-start rounded-lg px-1.5 py-1 text-[10px] font-bold text-inu-700 transition-colors hover:bg-inu-50 disabled:opacity-40 motion-reduce:transition-none"
                        >
                          Mark read
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <Link
                to="/notifications"
                onClick={() => setOpen(false)}
                className="mt-2 block rounded-xl bg-slate-50 py-2 text-center text-xs font-bold text-inu-700 transition-colors hover:bg-slate-100 motion-reduce:transition-none"
              >
                View all notifications
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
