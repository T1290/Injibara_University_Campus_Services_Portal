import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { notificationApi } from '@/services/notificationApi';
import { getApiErrorMessage } from '@/services/api';
import { normalizeNotificationList } from '@/utils/notificationHelpers';
import { formatDateTime } from '@/components/admin/adminFormatters';
import Card, { CardBody } from '@/components/ui/Card';
import LoadingState from '@/components/ui/LoadingState';
import { cn } from '@/utils/cn';

/**
 * Shared dashboard panel showing recent account notifications with an optional
 * role-specific activity footer and a link to /notifications.
 */
export default function RecentNotificationsCard({
  notifications: externalNotifications,
  loading: externalLoading,
  error: externalError,
  autoLoad = false,
  refreshKey = 0,
  title = 'Notifications',
  description = 'Recent account updates',
  emptyMessage = 'No notifications yet.',
  activityTitle,
  activityContent,
  className,
}) {
  const [internalState, setInternalState] = useState({
    items: [],
    loading: autoLoad,
    error: '',
  });

  useEffect(() => {
    if (!autoLoad) return undefined;
    let active = true;

    notificationApi
      .list({ page: 1, pageSize: 5 })
      .then((payload) => {
        if (!active) return;
        setInternalState({
          items: normalizeNotificationList(payload).items,
          loading: false,
          error: '',
        });
      })
      .catch((err) => {
        if (!active) return;
        setInternalState({
          items: [],
          loading: false,
          error: getApiErrorMessage(err),
        });
      });

    return () => {
      active = false;
    };
  }, [autoLoad, refreshKey]);

  const items = externalNotifications ?? internalState.items;
  const loading = externalLoading ?? internalState.loading;
  const error = externalError ?? internalState.error;

  return (
    <Card className={cn('h-full', className)}>
      <CardBody className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
              <Bell className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">{description}</p>
          </div>
          <Link to="/notifications" className="shrink-0 text-xs font-bold text-[#064E3B] hover:underline">
            View All
          </Link>
        </div>

        {loading ? (
          <LoadingState label="Loading notifications..." />
        ) : error ? (
          <p className="mt-4 rounded-xl bg-rose-50 px-4 py-4 text-xs font-medium text-rose-700">{error}</p>
        ) : items.length === 0 ? (
          <p className="mt-5 rounded-xl bg-[#F8FAF9] px-4 py-5 text-sm text-[#64748B]">{emptyMessage}</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {items.slice(0, 5).map((notification) => (
              <li key={notification.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-[#10233F]">{notification.title}</p>
                  {notification.isRead === false ? (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#EAB308]" aria-label="Unread" />
                  ) : null}
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#64748B]">{notification.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(notification.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}

        {activityTitle && activityContent ? (
          <div className="mt-auto border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-[#10233F]">{activityTitle}</p>
            <div className="mt-2">{activityContent}</div>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
