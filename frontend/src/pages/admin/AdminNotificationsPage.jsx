import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { EmptyState, ErrorAlert, LoadingState, PageHeader, SuccessBanner, } from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
export function AdminNotificationsPage() {
    const [items, setItems] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [banner, setBanner] = useState('');
    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await adminApi.listNotifications({ unreadOnly, limit: 50 });
            setItems(data.items);
            setUnreadCount(data.unreadCount);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setLoading(false);
        }
    }, [unreadOnly]);
    useEffect(() => {
        let current = true;
        adminApi.listNotifications({ unreadOnly, limit: 50 })
            .then((data) => {
            if (current) {
                setError('');
                setItems(data.items);
                setUnreadCount(data.unreadCount);
            }
        })
            .catch((err) => {
            if (current)
                setError(getApiErrorMessage(err));
        })
            .finally(() => {
            if (current)
                setLoading(false);
        });
        return () => {
            current = false;
        };
    }, [unreadOnly]);
    const markRead = async (id) => {
        try {
            await adminApi.markNotificationRead(id);
            await load();
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
    };
    const markAll = async () => {
        try {
            await adminApi.markAllNotificationsRead();
            setBanner('All notifications marked as read.');
            await load();
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
    };
    return (<div className="space-y-6">
      <PageHeader title="Notifications" description="System notifications delivered to your administrator account." actions={<div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20">
              <input type="checkbox" checked={unreadOnly} onChange={(e) => {
                setLoading(true);
                setError('');
                setUnreadOnly(e.target.checked);
            }} className="accent-[#EAB308]"/>
              Unread only ({unreadCount})
            </label>
            {unreadCount > 0 && (<button type="button" onClick={() => void markAll()} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#EAB308] px-4 py-2 text-xs font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]">
                <CheckCheck className="h-4 w-4"/>
                Mark All Read
              </button>)}
          </div>}/>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')}/>}
      {error && <ErrorAlert message={error}/>}

      {loading && items.length === 0 ? (<LoadingState label="Loading notifications…"/>) : items.length === 0 ? (<EmptyState icon={<Bell className="h-6 w-6"/>} title="No notifications" description={unreadOnly
                ? 'You have no unread notifications.'
                : 'No notifications have been recorded for your account yet.'}/>) : (<section className="space-y-3">
          {items.map((item) => (<article key={item.id} className={`flex flex-col justify-between gap-3 rounded-2xl border p-5 shadow-xs sm:flex-row sm:items-center ${item.isRead
                    ? 'border-[#e0ebe5] bg-white'
                    : 'border-emerald-200 bg-[#f4faf6]'}`}>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#e3f1e9] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0b533b]">
                    {formatEnumLabel(item.type)}
                  </span>
                  <span className="text-xs text-[#5d7080]">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-[#0f233a]">{item.title}</h3>
                <p className="mt-1 text-sm text-[#3e5263]">{item.message}</p>
              </div>
              {!item.isRead && (<button type="button" onClick={() => void markRead(item.id)} className="shrink-0 rounded-xl border border-[#0b533b]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b533b] hover:bg-emerald-50">
                  Mark as read
                </button>)}
            </article>))}
        </section>)}
    </div>);
}
