import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  RefreshCw,
  ScrollText,
  UserCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminApi } from '@/services/adminApi';
import { reportApi } from '@/services/reportApi';
import { getApiErrorMessage } from '@/services/api';
import { ErrorAlert, LoadingState, StatusBadge } from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
import AnalyticsSummary from '@/components/reports/AnalyticsCards';
import WelcomeBanner from '@/components/dashboard/WelcomeBanner';

const PERIODS = [
  { label: '7 Days', days: 7 },
  { label: '30 Days', days: 30 },
  { label: '90 Days', days: 90 },
];

function getDateRange(days) {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - (days - 1));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function StatCard({ label, value, support, icon: Icon, accent, to, index = 0 }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6d7f8e]">
            {label}
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-[#10233F] tabular-nums">
            {value}
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf6f1] text-[#0b533b] ring-1 ring-[#0b533b]/10">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#66798a]">{support}</p>
    </>
  );

  const classes = `inu-notif-enter relative overflow-hidden rounded-2xl border border-[#e0ebe5] border-l-4 bg-white p-5 shadow-sm ${accent} ${
    to
      ? 'btn-press transition duration-200 hover:-translate-y-0.5 hover:border-[#9FCDB8] hover:shadow-[0_12px_26px_rgba(15,35,50,0.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55]'
      : ''
  }`;

  const style = { animationDelay: `${index * 45}ms` };

  return to ? (
    <Link
      to={to}
      style={style}
      className={classes}
      aria-label={`${label}: ${value}. ${support}`}
    >
      {content}
    </Link>
  ) : (
    <article style={style} className={classes}>
      {content}
    </article>
  );
}

export function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);
  const [recentAuditLogs, setRecentAuditLogs] = useState([]);
  const [activity, setActivity] = useState([]);
  const [statusDistribution, setStatusDistribution] = useState([]);
  const [categoryDistribution, setCategoryDistribution] = useState([]);
  const [period, setPeriod] = useState(PERIODS[1]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);

  const load = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError('');
    const range = getDateRange(period.days);

    try {
      const [overview, requests, audit, report] = await Promise.all([
        adminApi.getOverview(),
        adminApi.listRequests({ page: 1, pageSize: 5 }),
        adminApi.listAuditLogs({ page: 1, pageSize: 6 }),
        reportApi.getOverview(range),
      ]);

      if (seq !== requestSeqRef.current) return;

      setData(overview);
      setRecentRequests(requests?.items ?? []);
      setRecentAuditLogs(audit?.items ?? []);
      setActivity(
        Array.isArray(report?.trends)
          ? report.trends
          : overview?.charts?.monthlyActivity ?? [],
      );
      setStatusDistribution(
        report?.distributions?.byStatus ?? overview?.charts?.requestsByStatus ?? [],
      );
      setCategoryDistribution(
        report?.distributions?.byCategory ?? overview?.charts?.requestsByCategory ?? [],
      );
    } catch (loadError) {
      if (seq !== requestSeqRef.current) return;
      setError(getApiErrorMessage(loadError));
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [period]);

  useEffect(() => {
    void load();
    return () => {
      requestSeqRef.current += 1;
    };
  }, [load]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const rangeLabel = useMemo(() => {
    const { from, to } = getDateRange(period.days);
    return `${from} – ${to}`;
  }, [period.days]);

  const formattedDate = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    [],
  );

  if (loading && !data) {
    return <LoadingState label="Loading live portal metrics..." />;
  }
  if (error && !data) {
    return (
      <div className="space-y-4">
        <ErrorAlert message={error} />
      </div>
    );
  }
  if (!data) return null;

  const { summary } = data;

  return (
    <div className="space-y-6">
      {error && (
        <div className="inu-notif-enter">
          <ErrorAlert message={error} />
        </div>
      )}

      <WelcomeBanner
        eyebrow="Dashboard"
        title={`${greeting}, Administrator`}
        description="Monitor campus services and coordinate operations."
        actions={
          <>
            <span className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs">
              <CalendarDays className="h-4 w-4 text-[#EAB308]" aria-hidden="true" />
              {formattedDate}
            </span>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </>
        }
      />

      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          index={0}
          label="Total Users"
          value={summary.totalUsers}
          support={`${summary.activeUsers} active · ${summary.inactiveUsers} inactive · ${summary.suspendedUsers} suspended`}
          icon={Users}
          accent="border-l-[#0b533b]"
          to="/workspace/users"
        />
        <StatCard
          index={1}
          label="Active Users"
          value={summary.activeUsers}
          support="Accounts permitted to authenticate"
          icon={UserCheck}
          accent="border-l-[#16A05D]"
          to="/workspace/users"
        />
        <StatCard
          index={2}
          label="Service Requests"
          value={summary.totalRequests}
          support={`${summary.rejectedRequests} rejected requests`}
          icon={ClipboardList}
          accent="border-l-[#3B82A0]"
          to="/workspace/requests"
        />
        <StatCard
          index={3}
          label="Pending Requests"
          value={summary.pendingRequests}
          support="Submitted, under review, or awaiting information"
          icon={Clock3}
          accent="border-l-[#EAB308]"
          to="/workspace/requests"
        />
      </section>

      <section className="surface-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#eaf1ed] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#10233F]">Analytics &amp; Trends</h2>
            <p className="text-xs text-[#66798a] tabular-nums">Window: {rangeLabel}</p>
          </div>
          <div
            role="group"
            aria-label="Analytics time period"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-[#f4f7f6] p-1 ring-1 ring-[#dde7e2]"
          >
            {PERIODS.map((option) => {
              const active = period.label === option.label;
              return (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPeriod(option)}
                  className={`btn-press rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#0b533b] text-white shadow-xs'
                      : 'text-[#4f6272] hover:bg-white hover:text-[#10233F]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5">
          <AnalyticsSummary
            byStatus={statusDistribution}
            byCategory={categoryDistribution}
            trends={activity}
            loading={loading}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#eaf1ed] px-5 py-4">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#10233F]">
              <ClipboardList className="h-4.5 w-4.5 text-[#0b533b]" aria-hidden="true" />
              Recent Service Requests
            </h3>
            <Link to="/workspace/requests" className="link text-xs">
              View All
            </Link>
          </div>
          {recentRequests.length === 0 ? (
            <p className="p-5 text-sm text-[#66798a]">No service requests recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-shell min-w-[620px] text-xs">
                <thead>
                  <tr>
                    <th className="px-5 py-3">Request ID</th>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">Requester</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2ef]">
                  {recentRequests.map((request) => (
                    <tr key={request.id} className="text-[#10233F]">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#0b533b]">
                        {request.referenceNumber}
                      </td>
                      <td className="max-w-[180px] truncate px-5 py-3 font-semibold">
                        {request.title}
                      </td>
                      <td className="px-5 py-3 text-[#66798a]">
                        {request.requester?.fullName || 'Unknown requester'}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge value={request.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-[#66798a] tabular-nums">
                        {formatDateTime(request.submittedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center justify-between border-b border-[#eaf1ed] pb-4">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#10233F]">
              <ScrollText className="h-4.5 w-4.5 text-[#0b533b]" aria-hidden="true" />
              Recent System Activity
            </h3>
            <Link to="/workspace/audit-logs" className="link text-xs">
              View All
            </Link>
          </div>
          {recentAuditLogs.length === 0 ? (
            <p className="pt-5 text-sm text-[#66798a]">No audit entries found.</p>
          ) : (
            <ol className="mt-4 space-y-0">
              {recentAuditLogs.map((log, idx) => {
                const isLast = idx === recentAuditLogs.length - 1;
                return (
                  <li
                    key={log.id}
                    className={`relative grid grid-cols-[20px_1fr] gap-3 ${
                      isLast ? '' : 'pb-4'
                    }`}
                  >
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="absolute top-6 bottom-0 left-[9px] w-px bg-[#dce8e2]"
                      />
                    )}
                    <span className="relative z-10 mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#edf6f1] text-[#0b533b] ring-2 ring-white">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#10233F]">
                        {formatEnumLabel(log.action)}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[#66798a]">
                        {log.description || `${log.entityType} updated`}
                      </p>
                      <p className="mt-1 text-[11px] text-[#94a3b8] tabular-nums">
                        {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}