import { useCallback, useEffect, useMemo, useState } from 'react';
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

const PERIODS = [
  { label: '7 Days', days: 7 },
  { label: '30 Days', days: 30 },
  { label: '90 Days', days: 90 },
];

function StatCard({ label, value, support, icon: Icon, accent, to }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#6d7f8e]">{label}</p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-[#10233F]">{value}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#edf6f1] text-[#0b533b]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#66798a]">{support}</p>
    </>
  );
  const classes = `relative overflow-hidden rounded-2xl border border-[#e0ebe5] border-l-4 bg-white p-5 shadow-sm ${accent} ${
    to
      ? 'transition hover:border-[#9FCDB8] hover:shadow-[0_10px_24px_rgba(15,35,50,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] motion-reduce:transition-none'
      : ''
  }`;
  return to ? (
    <Link to={to} className={classes} aria-label={`${label}: ${value}. ${support}`}>
      {content}
    </Link>
  ) : (
    <article className={classes}>{content}</article>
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

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - (period.days - 1));

    try {
      const [overview, requests, audit, report] = await Promise.all([
        adminApi.getOverview(),
        adminApi.listRequests({ page: 1, pageSize: 5 }),
        adminApi.listAuditLogs({ page: 1, pageSize: 6 }),
        reportApi.getOverview({
          from: from.toISOString().slice(0, 10),
          to: to.toISOString().slice(0, 10),
        }),
      ]);
      setData(overview);
      setRecentRequests(requests.items ?? []);
      setRecentAuditLogs(audit.items ?? []);
      setActivity(Array.isArray(report.trends) ? report.trends : overview.charts?.monthlyActivity ?? []);
      setStatusDistribution(report.distributions?.byStatus ?? overview.charts?.requestsByStatus ?? []);
      setCategoryDistribution(report.distributions?.byCategory ?? overview.charts?.requestsByCategory ?? []);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    // Initial and period-change loads start asynchronous API requests.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  if (loading && !data) {
    return <LoadingState label="Loading live portal metrics..." />;
  }
  if (error && !data) {
    return <div className="space-y-4"><ErrorAlert message={error} /></div>;
  }
  if (!data) return null;

  const { summary } = data;

  return (
    <div className="space-y-6">
      {error && <ErrorAlert message={error} />}

      <section className="relative overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white px-5 py-5 shadow-sm sm:px-7">
        <div className="absolute bottom-0 right-0 h-28 w-64 rounded-tl-[100px] bg-[#edf6f1]" aria-hidden="true" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0b533b]">Dashboard</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#10233F] sm:text-3xl">
              {greeting}, Administrator
            </h2>
            <p className="mt-2 text-sm text-[#66798a]">Monitor campus services and coordinate operations.</p>
            <span className="mt-3 block h-1 w-16 rounded-full bg-gold-400" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-xl border border-[#dde7e2] bg-white px-3.5 py-2 text-xs font-semibold text-[#4f6272]">
              <CalendarDays className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </section>

      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Users" value={summary.totalUsers} support={`${summary.activeUsers} active · ${summary.inactiveUsers} inactive · ${summary.suspendedUsers} suspended`} icon={Users} accent="border-l-[#0b533b]" to="/workspace/users" />
        <StatCard label="Active Users" value={summary.activeUsers} support="Accounts permitted to authenticate" icon={UserCheck} accent="border-l-[#16A05D]" to="/workspace/users" />
        <StatCard label="Service Requests" value={summary.totalRequests} support={`${summary.rejectedRequests} rejected requests`} icon={ClipboardList} accent="border-l-[#3B82A0]" to="/workspace/requests" />
        <StatCard label="Pending Requests" value={summary.pendingRequests} support="Submitted, under review, or awaiting information" icon={Clock3} accent="border-l-[#EAB308]" to="/workspace/requests" />
      </section>

      <section className="flex flex-wrap items-center justify-end gap-2">
        {PERIODS.map((option) => (
          <button
            key={option.label}
            type="button"
            onClick={() => setPeriod(option)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
              period.label === option.label
                ? 'border-[#0b533b] bg-[#0b533b] text-white'
                : 'border-[#dde7e2] bg-white text-[#4f6272] hover:border-[#b7cfc0]'
            }`}
          >
            {option.label}
          </button>
        ))}
      </section>

      <AnalyticsSummary
        byStatus={statusDistribution}
        byCategory={categoryDistribution}
        trends={activity}
        loading={loading}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#eaf1ed] px-5 py-4">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#10233F]">
              <ClipboardList className="h-4.5 w-4.5 text-[#0b533b]" aria-hidden="true" />
              Recent Service Requests
            </h3>
            <Link to="/workspace/requests" className="text-xs font-bold text-[#0b533b] hover:underline">View All</Link>
          </div>
          {recentRequests.length === 0 ? (
            <p className="p-5 text-sm text-[#66798a]">No service requests recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="bg-[#f8fbf9] text-[11px] uppercase tracking-wide text-[#66798a]">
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
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#0b533b]">{request.referenceNumber}</td>
                      <td className="max-w-[180px] truncate px-5 py-3 font-semibold">{request.title}</td>
                      <td className="px-5 py-3 text-[#66798a]">{request.requester?.fullName || 'Unknown requester'}</td>
                      <td className="px-5 py-3"><StatusBadge value={request.status} /></td>
                      <td className="whitespace-nowrap px-5 py-3 text-[#66798a]">{formatDateTime(request.submittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#eaf1ed] pb-4">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#10233F]">
              <ScrollText className="h-4.5 w-4.5 text-[#0b533b]" aria-hidden="true" />
              Recent System Activity
            </h3>
            <Link to="/workspace/audit-logs" className="text-xs font-bold text-[#0b533b] hover:underline">View All</Link>
          </div>
          {recentAuditLogs.length === 0 ? (
            <p className="pt-5 text-sm text-[#66798a]">No audit entries found.</p>
          ) : (
            <ol className="mt-4 space-y-0">
              {recentAuditLogs.map((log) => (
                <li key={log.id} className="relative grid grid-cols-[20px_1fr] gap-3 pb-4">
                  <span className="relative z-10 mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#edf6f1] text-[#0b533b]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#10233F]">{formatEnumLabel(log.action)}</p>
                    <p className="mt-1 text-xs leading-5 text-[#66798a]">
                      {log.description || `${log.entityType} updated`}
                    </p>
                    <p className="mt-1 text-[11px] text-[#94a3b8]">{formatDateTime(log.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
