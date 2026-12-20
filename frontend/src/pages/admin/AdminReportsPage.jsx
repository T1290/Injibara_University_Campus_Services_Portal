import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Loader2,
  Star,
  Users,
} from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import {
  ErrorAlert,
  LoadingState,
  PageHeader,
  StatCard,
} from '@/components/admin/AdminUi';
import { formatEnumLabel } from '@/components/admin/adminFormatters';
import { CategoryDistributionCard } from '@/components/reports/AnalyticsCards';
import Button from '@/components/ui/Button';

function formatIsoDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - (days - 1));
  return d.toISOString().slice(0, 10);
}

export function AdminReportsPage() {
  const [data, setData] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);

  const rangeInvalid = Boolean(from && to && from > to);

  const load = useCallback(
    async (overrideFrom = from, overrideTo = to) => {
      if (overrideFrom && overrideTo && overrideFrom > overrideTo) {
        setError('From Date cannot be later than To Date.');
        return;
      }

      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError('');
      try {
        const report = await adminApi.getReports({
          from: overrideFrom || undefined,
          to: overrideTo || undefined,
        });
        if (seq !== requestSeqRef.current) return;
        setData(report);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setError(getApiErrorMessage(err));
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [from, to],
  );

  useEffect(() => {
    if (rangeInvalid) return undefined;

    let current = true;
    const seq = ++requestSeqRef.current;

    adminApi
      .getReports({
        from: from || undefined,
        to: to || undefined,
      })
      .then((report) => {
        if (!current || seq !== requestSeqRef.current) return;
        setData(report);
        setError('');
      })
      .catch((err) => {
        if (!current || seq !== requestSeqRef.current) return;
        setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current && seq === requestSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      current = false;
      requestSeqRef.current += 1;
    };
  }, [from, to, rangeInvalid]);

  const changeFrom = (value) => {
    setError('');
    if (!(value && to && value > to)) setLoading(true);
    setFrom(value);
  };

  const changeTo = (value) => {
    setError('');
    if (!(from && value && from > value)) setLoading(true);
    setTo(value);
  };

  const applyPreset = (days) => {
    const nextTo = new Date().toISOString().slice(0, 10);
    const nextFrom = formatIsoDaysAgo(days);
    setLoading(true);
    setError('');
    setFrom(nextFrom);
    setTo(nextTo);
  };

  const clearDates = () => {
    setLoading(true);
    setFrom('');
    setTo('');
    setError('');
  };

  const handleExportCsv = async () => {
    if (rangeInvalid) {
      setError('Fix the date range before exporting CSV.');
      return;
    }
    setExporting(true);
    setError('');
    try {
      const blob = await adminApi.exportReportsCsv({
        from: from || undefined,
        to: to || undefined,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `inu-campserve-requests-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const categoryEntries = useMemo(() => {
    if (!Array.isArray(data?.byCategory)) return [];
    return data.byCategory.map((row) => ({
      id: row.id,
      name: row.name,
      total: row.total,
      secondary: `${row.resolved} resolved`,
    }));
  }, [data]);

  const maxRoleAssignments = useMemo(() => {
    const list = data?.usersByRole ?? [];
    return list.reduce((max, r) => Math.max(max, Number(r.activeAssignments) || 0), 0);
  }, [data]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Operational summaries computed directly from PostgreSQL service request, feedback, and role records."
        actions={
          <button
            type="button"
            disabled={exporting || rangeInvalid}
            onClick={() => void handleExportCsv()}
            className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {exporting ? 'Exporting…' : 'Export Requests CSV'}
          </button>
        }
      />

      {(rangeInvalid || error) && (
        <div className="inu-notif-enter">
          <ErrorAlert
            message={
              rangeInvalid ? 'From Date cannot be later than To Date.' : error
            }
          />
        </div>
      )}

      {/* Date Range Filters */}
      <section
        aria-label="Report date filters"
        className="surface-card flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="report-from-date" className="field-label mb-1 block text-xs text-[#0f233a]">
              From Date
            </label>
            <input
              id="report-from-date"
              type="date"
              value={from}
              onChange={(e) => changeFrom(e.target.value)}
              className="h-10 rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:ring-2 focus:ring-[#0b533b]/15"
            />
          </div>
          <div>
            <label htmlFor="report-to-date" className="field-label mb-1 block text-xs text-[#0f233a]">
              To Date
            </label>
            <input
              id="report-to-date"
              type="date"
              value={to}
              onChange={(e) => changeTo(e.target.value)}
              className="h-10 rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:ring-2 focus:ring-[#0b533b]/15"
            />
          </div>
          <Button
            type="button"
            onClick={() => void load(from, to)}
            icon={Filter}
            loading={loading}
            disabled={rangeInvalid}
            aria-label="Apply report date filters"
          >
            Apply
          </Button>
          {(from || to) && (
            <button
              type="button"
              onClick={clearDates}
              className="h-10 rounded-xl px-3 text-xs font-semibold text-[#0b533b] transition hover:bg-[#edf6f1]"
            >
              Clear dates
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Presets:
          </span>
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => applyPreset(days)}
              className="btn-press rounded-lg border border-[#dde7e2] bg-[#f8fbf9] px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1] hover:text-[#0b533b]"
            >
              {days}d
            </button>
          ))}
        </div>
      </section>

      {rangeInvalid && (
        <p role="status" className="text-xs font-semibold text-amber-800">
          From Date is after To Date — adjust the range to apply or export.
        </p>
      )}

      {loading && !data ? (
        <LoadingState label="Generating report…" />
      ) : data ? (
        <>
          {/* Summary Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 [&>*]:inu-notif-enter [&>*]:tabular-nums">
            <StatCard
              label="Requests in Period"
              value={data.metrics.totalRequests}
              subtext={`${data.metrics.resolvedRequests} completed`}
              icon={<BarChart3 className="h-5 w-5" />}
            />
            <StatCard
              label="Resolution Rate"
              value={
                data.metrics.resolutionRatePercent !== null
                  ? `${data.metrics.resolutionRatePercent}%`
                  : 'N/A'
              }
              subtext="Completed / total requests"
              icon={<CheckCircle2 className="h-5 w-5" />}
              accent="green"
            />
            <StatCard
              label="Avg. Resolution Time"
              value={
                data.metrics.averageResolutionHours !== null
                  ? `${data.metrics.averageResolutionHours} hrs`
                  : 'N/A'
              }
              subtext="Submitted to resolved timestamp"
              icon={<Clock className="h-5 w-5" />}
              accent="navy"
            />
            <StatCard
              label="Feedback Rating"
              value={
                data.metrics.averageRating !== null
                  ? `${data.metrics.averageRating} / 5`
                  : 'N/A'
              }
              subtext={`${data.metrics.feedbackCount} feedback responses`}
              icon={<Star className="h-5 w-5" />}
              accent="amber"
            />
          </div>

          {/* Breakdowns */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="inu-notif-enter">
              <CategoryDistributionCard entries={categoryEntries} />
            </div>

            <section className="surface-card inu-notif-enter overflow-hidden p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#0f233a]">Team Workload Summary</h3>
                <span className="text-xs font-medium text-[#64748B] tabular-nums">
                  {data.byTeam?.length ?? 0} teams
                </span>
              </div>
              {!data.byTeam?.length ? (
                <p className="mt-4 text-xs text-[#64748B]">No team workload rows for this period.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="table-shell text-xs">
                    <thead>
                      <tr>
                        <th>Service Team</th>
                        <th className="text-right">Total</th>
                        <th className="text-right">Active</th>
                        <th className="text-right">Resolved</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.byTeam.map((row) => (
                        <tr key={row.id}>
                          <td className="font-semibold text-[#0f233a]">{row.name}</td>
                          <td className="text-right tabular-nums">{row.total}</td>
                          <td className="text-right tabular-nums">{row.active}</td>
                          <td className="text-right font-semibold text-[#0b533b] tabular-nums">
                            {row.resolved}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="surface-card inu-notif-enter p-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#0f233a]">
                  <Users className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
                  Role Assignment Distribution
                </h3>
              </div>
              {!data.usersByRole?.length ? (
                <p className="mt-4 text-xs text-[#64748B]">No role assignments recorded.</p>
              ) : (
                <div className="mt-4 space-y-3 text-xs">
                  {data.usersByRole.map((role) => {
                    const count = Number(role.activeAssignments) || 0;
                    const widthPct =
                      maxRoleAssignments > 0
                        ? Math.max(6, Math.round((count / maxRoleAssignments) * 100))
                        : 0;
                    return (
                      <div key={role.code} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#0f233a]">{role.name}</span>
                          <span className="rounded-full bg-[#eef6f1] px-2.5 py-0.5 font-bold text-[#0b533b] tabular-nums">
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef3f1]">
                          <div
                            className="h-full rounded-full bg-[#0b533b] transition-all duration-300"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="surface-card inu-notif-enter p-6">
              <h3 className="text-base font-bold text-[#0f233a]">Status &amp; Priority Counts</h3>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <div className="space-y-2.5 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#5d7080]">By Status</p>
                  {!data.byStatus?.length ? (
                    <p className="text-[#64748B]">No status counts.</p>
                  ) : (
                    data.byStatus.map((row) => (
                      <div
                        key={row.status}
                        className="flex items-center justify-between rounded-lg bg-[#f8fbf9] px-3 py-2"
                      >
                        <span className="text-[#334155]">{formatEnumLabel(row.status)}</span>
                        <span className="font-bold text-[#0f233a] tabular-nums">{row.count}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2.5 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#5d7080]">By Priority</p>
                  {!data.byPriority?.length ? (
                    <p className="text-[#64748B]">No priority counts.</p>
                  ) : (
                    data.byPriority.map((row) => (
                      <div
                        key={row.priority}
                        className="flex items-center justify-between rounded-lg bg-[#f8fbf9] px-3 py-2"
                      >
                        <span className="text-[#334155]">{formatEnumLabel(row.priority)}</span>
                        <span className="font-bold text-[#0f233a] tabular-nums">{row.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}