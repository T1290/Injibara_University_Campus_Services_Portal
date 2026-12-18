import { useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { reportApi } from '@/services/reportApi';
import { getApiErrorMessage } from '@/services/api';
import {
  buildReportParams,
  formatCount,
  formatHours,
  formatPercent,
  normalizeAssignmentReport,
  normalizeOverview,
  normalizeResolutionPerformance,
  normalizeServicePerformance,
  normalizeTechnicianPerformance,
} from '@/utils/reportHelpers';
import { formatEnumLabel } from '@/components/admin/adminFormatters';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import StatCard from '@/components/ui/StatCard';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import LoadingState from '@/components/ui/LoadingState';
import Badge from '@/components/ui/Badge';
import AnalyticsSummary from '@/components/reports/AnalyticsCards';

const EMPTY_FILTERS = { from: '', to: '' };

export default function ReportsOverview({
  title = 'Service reports',
  description = 'Live operational summaries from the CampServe reporting API.',
}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterError, setFilterError] = useState('');
  const [assignmentReport, setAssignmentReport] = useState(null);
  const [technicianReport, setTechnicianReport] = useState(null);
  const [resolutionReport, setResolutionReport] = useState(null);
  const [serviceReport, setServiceReport] = useState(null);
  const [extrasLoading, setExtrasLoading] = useState(true);
  const [extrasError, setExtrasError] = useState('');

  useEffect(() => {
    let active = true;
    reportApi
      .getOverview(buildReportParams(applied))
      .then((payload) => {
        if (!active) return;
        setReport(normalizeOverview(payload));
        setError('');
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applied]);

  useEffect(() => {
    let active = true;
    const params = buildReportParams(applied);
    Promise.allSettled([
      reportApi.getAssignments(params),
      reportApi.getTechnicianPerformance(params),
      reportApi.getResolutionPerformance(params),
      reportApi.getServicePerformance(params),
    ]).then((results) => {
      if (!active) return;
      const [assignments, technicians, resolutions, services] = results;
      if (assignments.status === 'fulfilled') {
        setAssignmentReport(normalizeAssignmentReport(assignments.value));
      }
      if (technicians.status === 'fulfilled') {
        setTechnicianReport(normalizeTechnicianPerformance(technicians.value));
      }
      if (resolutions.status === 'fulfilled') {
        setResolutionReport(normalizeResolutionPerformance(resolutions.value));
      }
      if (services.status === 'fulfilled') {
        setServiceReport(normalizeServicePerformance(services.value));
      }
      setExtrasError(
        results.some((result) => result.status === 'rejected')
          ? 'Some report sections could not be loaded.'
          : '',
      );
      setExtrasLoading(false);
    });
    return () => {
      active = false;
    };
  }, [applied]);

  const startReload = (nextFilters) => {
    setFilterError('');
    setLoading(true);
    setExtrasLoading(true);
    setExtrasError('');
    setApplied(nextFilters);
  };

  const apply = (event) => {
    event.preventDefault();
    try {
      buildReportParams(filters);
      startReload({ ...filters });
    } catch (err) {
      setFilterError(err.message);
    }
  };

  const reset = () => {
    setFilters(EMPTY_FILTERS);
    startReload({ ...EMPTY_FILTERS });
  };

  const refresh = () => {
    startReload((current) => ({ ...current }));
  };

  const summary = report?.summary ?? {};
  const distributions = report?.distributions ?? { byStatus: [], byCategory: [], byLocation: [] };
  const trends = report?.trends ?? [];

  const dateInputClass =
    'h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-colors focus:border-inu-500 focus:ring-2 focus:ring-inu-100 motion-reduce:transition-none';

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader
          title={title}
          description={description}
          icon={BarChart3}
          actions={
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={refresh}
              disabled={loading || extrasLoading}
            >
              Refresh
            </Button>
          }
        />
        <CardBody>
          <form onSubmit={apply} className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="report-from" className="field-label mb-1 block">
                From date
              </label>
              <input
                id="report-from"
                type="date"
                value={filters.from}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, from: event.target.value }))
                }
                className={dateInputClass}
              />
            </div>
            <div>
              <label htmlFor="report-to" className="field-label mb-1 block">
                To date
              </label>
              <input
                id="report-to"
                type="date"
                value={filters.to}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, to: event.target.value }))
                }
                className={dateInputClass}
              />
            </div>
            <Button type="submit" size="sm">
              Apply
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={reset}>
              Reset
            </Button>
            {(applied.from || applied.to) && (
              <Badge tone="slate">
                Period: {applied.from || 'start'} to {applied.to || 'today'}
              </Badge>
            )}
          </form>
          {filterError && (
            <Alert type="error" className="mt-3">
              {filterError}
            </Alert>
          )}
        </CardBody>
      </Card>

      {error && (
        <Alert type="error" title="Could not load reports">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card>
          <LoadingState label="Loading reports..." />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total requests"
              value={formatCount(summary.totalRequests)}
              tone="green"
              hint="Filtered reporting period"
            />
            <StatCard
              label="Pending"
              value={formatCount(summary.pendingRequests)}
              tone="amber"
              hint="Submitted, under review or awaiting information"
            />
            <StatCard
              label="Resolved"
              value={formatCount(summary.resolved)}
              tone="sky"
              hint="Awaiting closure"
            />
            <StatCard
              label="Closed"
              value={formatCount(summary.closed)}
              tone="slate"
              hint="Completed lifecycle"
            />
            <StatCard
              label="Cancelled"
              value={formatCount(summary.cancelled)}
              tone="rose"
              hint="Withdrawn before assignment"
            />
            <StatCard
              label="Reopened"
              value={formatCount(summary.reopened)}
              tone="violet"
              hint="Returned after closure"
            />
            <StatCard
              label="Avg. resolution"
              value={formatHours(summary.averageResolutionHours)}
              tone="gold"
              hint="Submitted to resolved"
            />
            <StatCard
              label="Completion rate"
              value={formatPercent(summary.completionRatePercent)}
              tone="green"
              hint="Closed / eligible requests"
            />
          </div>

          <AnalyticsSummary
            byStatus={distributions.byStatus}
            byCategory={distributions.byCategory}
            trends={trends}
          />

          {extrasError && <Alert type="warning">{extrasError}</Alert>}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Assignments" description="Operational assignment workload." />
              <CardBody>
                {extrasLoading ? (
                  <LoadingState label="Loading assignment report..." />
                ) : assignmentReport ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 p-2">
                        <p className="text-[11px] text-slate-500">Active</p>
                        <p className="text-lg font-bold">
                          {formatCount(assignmentReport.activeAssignments)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <p className="text-[11px] text-slate-500">Unassigned active</p>
                        <p className="text-lg font-bold">
                          {formatCount(assignmentReport.unassignedActiveRequests)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <p className="text-[11px] text-slate-500">Avg acceptance</p>
                        <p className="text-lg font-bold">
                          {formatHours(assignmentReport.averageAcceptanceHours)}
                        </p>
                      </div>
                    </div>
                    {Object.entries(assignmentReport.assignmentsByStatus).map(([status, count]) => (
                      <div key={status} className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {formatEnumLabel(status)}
                        </span>
                        <span className="font-bold">{count}</span>
                      </div>
                    ))}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Technician workload
                      </h4>
                      {assignmentReport.technicianWorkload.length === 0 ? (
                        <p className="mt-1 text-sm text-slate-500">No active workload.</p>
                      ) : (
                        <ul className="mt-1 space-y-1">
                          {assignmentReport.technicianWorkload.map((item) => (
                            <li key={item.technicianId} className="flex justify-between text-xs">
                              <span className="truncate">{item.fullName}</span>
                              <Badge tone="sky">{item.activeAssignments}</Badge>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : null}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Resolution review"
                description="Resolution outcomes and review time."
              />
              <CardBody>
                {extrasLoading ? (
                  <LoadingState label="Loading resolution report..." />
                ) : resolutionReport ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 p-2">
                        <p className="text-[11px] text-slate-500">Submitted</p>
                        <p className="text-lg font-bold">
                          {formatCount(resolutionReport.totalSubmitted)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <p className="text-[11px] text-slate-500">Avg review</p>
                        <p className="text-lg font-bold">
                          {formatHours(resolutionReport.averageReviewHours)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2">
                        <p className="text-[11px] text-slate-500">Rejected</p>
                        <p className="text-lg font-bold">
                          {formatCount(resolutionReport.rejectedResolutions)}
                        </p>
                      </div>
                    </div>
                    {Object.entries(resolutionReport.resolutionsByStatus).map(([status, count]) => (
                      <div key={status} className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {formatEnumLabel(status)}
                        </span>
                        <span className="font-bold">{count}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardBody>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Technician workload"
                description="Workload statistics - not a ranking or quality score."
              />
              <CardBody>
                {extrasLoading ? (
                  <LoadingState label="Loading technician report..." />
                ) : technicianReport ? (
                  <div>
                    {technicianReport.note && (
                      <p className="mb-2 text-xs text-slate-500">{technicianReport.note}</p>
                    )}
                    {technicianReport.technicians.length === 0 ? (
                      <p className="text-sm text-slate-500">No technician activity.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="table-shell">
                          <thead>
                            <tr>
                              <th>Technician</th>
                              <th>Assigned</th>
                              <th>Accepted</th>
                              <th>Declined</th>
                              <th>Completed</th>
                              <th>Active</th>
                              <th>Avg hours</th>
                            </tr>
                          </thead>
                          <tbody>
                            {technicianReport.technicians.map((row) => (
                              <tr key={row.technicianId}>
                                <td className="font-semibold">{row.fullName}</td>
                                <td>{formatCount(row.assigned)}</td>
                                <td>{formatCount(row.accepted)}</td>
                                <td>{formatCount(row.declined)}</td>
                                <td>{formatCount(row.completed)}</td>
                                <td>{formatCount(row.active)}</td>
                                <td>{formatHours(row.averageResolutionHours)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : null}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Service performance"
                description="Category and team totals with average resolution hours."
              />
              <CardBody>
                {extrasLoading ? (
                  <LoadingState label="Loading service report..." />
                ) : serviceReport ? (
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        By category
                      </h4>
                      {serviceReport.byCategory.length === 0 ? (
                        <p className="mt-1 text-sm text-slate-500">No category data.</p>
                      ) : (
                        <ul className="mt-1 space-y-1">
                          {serviceReport.byCategory.slice(0, 8).map((row) => (
                            <li key={row.id} className="flex justify-between text-xs">
                              <span className="truncate">{row.name}</span>
                              <span>
                                {formatCount(row.total)} total / {formatCount(row.resolved)} resolved
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        By team
                      </h4>
                      {serviceReport.byTeam.length === 0 ? (
                        <p className="mt-1 text-sm text-slate-500">No team data.</p>
                      ) : (
                        <ul className="mt-1 space-y-1">
                          {serviceReport.byTeam.slice(0, 8).map((row) => (
                            <li key={row.id} className="flex justify-between text-xs">
                              <span className="truncate">{row.name}</span>
                              <span>
                                {formatCount(row.total)} total / {formatCount(row.active)} active
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {serviceReport.averageResolutionHoursByTeam.length > 0 && (
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Average resolution hours by team
                        </h4>
                        <ul className="mt-1 space-y-1">
                          {serviceReport.averageResolutionHoursByTeam.map((row) => (
                            <li key={row.teamId ?? 'unassigned'} className="flex justify-between text-xs">
                              <span className="truncate">{row.name}</span>
                              <span>{formatHours(row.averageHours)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : null}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </section>
  );
}
