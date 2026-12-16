import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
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

const PERIODS = [
  { label: '7 Days', days: 7 },
  { label: '30 Days', days: 30 },
  { label: '90 Days', days: 90 },
];

function StatCard({ label, value, support, icon: Icon, accent }) {
  return (
    <article className={`relative overflow-hidden rounded-2xl border border-[#e0ebe5] border-l-4 bg-white p-5 shadow-sm ${accent}`}>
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
    </article>
  );
}

function RequestActivityChart({ trends, period }) {
  const width = 720;
  const height = 230;
  const chartTop = 24;
  const chartBottom = 188;
  const chartLeft = 44;
  const chartRight = 700;
  const maxValue = Math.max(1, ...trends.flatMap((item) => [item.submitted ?? 0, item.resolved ?? 0]));
  const step = trends.length > 1 ? (chartRight - chartLeft) / (trends.length - 1) : 0;
  const points = trends.map((item, index) => ({
    x: chartLeft + index * step,
    y: chartBottom - ((item.submitted ?? 0) / maxValue) * (chartBottom - chartTop),
  }));
  const resolvedPoints = trends.map((item, index) => ({
    x: chartLeft + index * step,
    y: chartBottom - ((item.resolved ?? 0) / maxValue) * (chartBottom - chartTop),
  }));
  const submittedLine = points.map((point) => `${point.x},${point.y}`).join(' ');
  const resolvedLine = resolvedPoints.map((point) => `${point.x},${point.y}`).join(' ');
  const areaPath = points.length
    ? `M ${points[0].x} ${chartBottom} L ${points.map((point) => `${point.x} ${point.y}`).join(' L ')} L ${points.at(-1).x} ${chartBottom} Z`
    : '';

  return (
    <section className="rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-[#10233F]">
            <Activity className="h-4.5 w-4.5 text-[#0b533b]" aria-hidden="true" />
            Request Activity
          </h3>
          <p className="mt-1 text-xs text-[#6d7f8e]">Submitted and resolved requests</p>
        </div>
        <span className="rounded-lg border border-[#dde7e2] bg-[#f8fbf9] px-3 py-1.5 text-xs font-semibold text-[#4f6272]">
          {period}
        </span>
      </div>

      {trends.length === 0 ? (
        <div className="mt-5 grid min-h-[230px] place-items-center rounded-xl bg-[#f8fbf9] text-sm text-[#6d7f8e]">
          No request activity for this period.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Request activity line chart" className="min-w-[600px] w-full">
            {[0, 1, 2, 3, 4].map((line) => {
              const y = chartTop + ((chartBottom - chartTop) / 4) * line;
              return <line key={line} x1={chartLeft} x2={chartRight} y1={y} y2={y} stroke="#e6eee9" strokeWidth="1" />;
            })}
            <path d={areaPath} fill="#16A05D" fillOpacity="0.12" />
            <polyline points={submittedLine} fill="none" stroke="#0b533b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={resolvedLine} fill="none" stroke="#86bfa2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {points.map((point, index) => (
              <g key={trends[index].month || index}>
                <circle cx={point.x} cy={point.y} r="4" fill="#0b533b" />
                <circle cx={resolvedPoints[index].x} cy={resolvedPoints[index].y} r="3" fill="#86bfa2" />
                <text x={point.x} y="218" textAnchor="middle" fontSize="11" fill="#66798a">
                  {trends[index].label || trends[index].month}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}

function StatusDistribution({ entries }) {
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  const segments = [
    { label: 'In Progress', color: '#16A05D', statuses: ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'REOPENED'] },
    { label: 'Pending', color: '#EAB308', statuses: ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION'] },
    { label: 'Completed', color: '#3B82A0', statuses: ['RESOLVED', 'CLOSED'] },
    { label: 'Rejected', color: '#DC2626', statuses: ['REJECTED'] },
  ].map((segment) => ({
    ...segment,
    count: entries
      .filter((entry) => segment.statuses.includes(entry.status))
      .reduce((sum, entry) => sum + entry.count, 0),
  }));

  let cursor = 0;
  const stops = segments.map((segment) => {
    const start = cursor;
    const end = total > 0 ? cursor + (segment.count / total) * 360 : cursor;
    cursor = end;
    return `${segment.color} ${start}deg ${end}deg`;
  });

  return (
    <section className="rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-sm">
      <h3 className="text-base font-bold text-[#10233F]">Requests by Status</h3>
      <p className="mt-1 text-xs text-[#6d7f8e]">Current workflow distribution</p>
      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
        <div
          className="relative h-44 w-44 shrink-0 rounded-full"
          style={{ background: total > 0 ? `conic-gradient(${stops.join(',')})` : '#edf2ef' }}
          role="img"
          aria-label={`${total} total requests`}
        >
          <div className="absolute inset-[28px] grid place-items-center rounded-full bg-white text-center">
            <div>
              <strong className="block text-2xl text-[#10233F]">{total}</strong>
              <span className="text-xs text-[#6d7f8e]">Total</span>
            </div>
          </div>
        </div>
        <div className="w-full max-w-[220px] space-y-2.5">
          {segments.map((segment) => {
            const percentage = total > 0 ? Math.round((segment.count / total) * 100) : 0;
            return (
              <div key={segment.label} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 font-semibold text-[#10233F]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: segment.color }} />
                  {segment.label}
                </span>
                <span className="font-bold text-[#4f6272]">{segment.count} · {percentage}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);
  const [recentAuditLogs, setRecentAuditLogs] = useState([]);
  const [activity, setActivity] = useState([]);
  const [statusDistribution, setStatusDistribution] = useState([]);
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
        <StatCard label="Total Users" value={summary.totalUsers} support={`${summary.activeUsers} active · ${summary.inactiveUsers} inactive · ${summary.suspendedUsers} suspended`} icon={Users} accent="border-l-[#0b533b]" />
        <StatCard label="Active Users" value={summary.activeUsers} support="Accounts permitted to authenticate" icon={UserCheck} accent="border-l-[#16A05D]" />
        <StatCard label="Service Requests" value={summary.totalRequests} support={`${summary.rejectedRequests} rejected requests`} icon={ClipboardList} accent="border-l-[#3B82A0]" />
        <StatCard label="Pending Requests" value={summary.pendingRequests} support="Submitted, under review, or awaiting information" icon={Clock3} accent="border-l-[#EAB308]" />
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

      <div className="grid gap-6 lg:grid-cols-[1.55fr_0.75fr]">
        <RequestActivityChart trends={activity} period={period.label} />
        <StatusDistribution entries={statusDistribution} />
      </div>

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
