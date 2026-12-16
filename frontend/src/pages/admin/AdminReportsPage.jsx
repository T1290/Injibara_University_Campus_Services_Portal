import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, Filter } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { ErrorAlert, LoadingState, PageHeader, StatCard, } from '@/components/admin/AdminUi';
import { formatEnumLabel } from '@/components/admin/adminFormatters';
export function AdminReportsPage() {
    const [data, setData] = useState(null);
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const report = await adminApi.getReports({
                from: from || undefined,
                to: to || undefined,
            });
            setData(report);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setLoading(false);
        }
    }, [from, to]);
    useEffect(() => {
        let current = true;
        adminApi.getReports({
            from: from || undefined,
            to: to || undefined,
        })
            .then((report) => {
            if (current) {
                setError('');
                setData(report);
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
    }, [from, to]);
    const handleExportCsv = async () => {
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
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setExporting(false);
        }
    };
    return (<div className="space-y-6">
      <PageHeader title="Reports & Analytics" description="Operational summaries computed directly from PostgreSQL service request, feedback, and role records." actions={<button type="button" disabled={exporting} onClick={() => void handleExportCsv()} className="inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#08422f] disabled:opacity-60">
            <Download className="h-4 w-4"/>
            {exporting ? 'Exporting…' : 'Export Requests CSV'}
          </button>}/>

      {error && <ErrorAlert message={error}/>}

      {/* Date Range Filters */}
      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-xs">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0f233a]">From Date</label>
          <input type="date" value={from} onChange={(e) => {
            setLoading(true);
            setError('');
            setFrom(e.target.value);
        }} className="h-10 rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0f233a]">To Date</label>
          <input type="date" value={to} onChange={(e) => {
            setLoading(true);
            setError('');
            setTo(e.target.value);
        }} className="h-10 rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"/>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#dce8e1] bg-[#f8fbf9] px-4 text-sm font-semibold text-[#0f233a] hover:bg-slate-100">
          <Filter className="h-4 w-4"/>
          Apply
        </button>
        {(from || to) && (<button type="button" onClick={() => {
                setFrom('');
                setTo('');
                setLoading(true);
                setError('');
            }} className="h-10 px-3 text-xs font-semibold text-[#0b533b] hover:underline">
            Clear dates
          </button>)}
      </section>

      {loading && !data ? (<LoadingState label="Generating report…"/>) : data ? (<>
          {/* Summary Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Requests in Period" value={data.metrics.totalRequests} subtext={`${data.metrics.resolvedRequests} completed`} icon={<BarChart3 className="h-5 w-5"/>}/>
            <StatCard label="Resolution Rate" value={data.metrics.resolutionRatePercent !== null
                ? `${data.metrics.resolutionRatePercent}%`
                : 'N/A'} subtext="Completed / total requests" icon={<BarChart3 className="h-5 w-5"/>} accent="green"/>
            <StatCard label="Avg. Resolution Time" value={data.metrics.averageResolutionHours !== null
                ? `${data.metrics.averageResolutionHours} hrs`
                : 'N/A'} subtext="Submitted to resolved timestamp" icon={<BarChart3 className="h-5 w-5"/>} accent="navy"/>
            <StatCard label="Feedback Rating" value={data.metrics.averageRating !== null
                ? `${data.metrics.averageRating} / 5`
                : 'N/A'} subtext={`${data.metrics.feedbackCount} feedback responses`} icon={<BarChart3 className="h-5 w-5"/>} accent="amber"/>
          </div>

          {/* Breakdowns */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#e0ebe5] bg-white p-6 shadow-xs">
              <h3 className="text-base font-bold text-[#0f233a]">Requests by Category</h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#e5eeea] text-[#5d7080]">
                    <tr>
                      <th className="py-2 font-bold">Category</th>
                      <th className="py-2 text-right font-bold">Total</th>
                      <th className="py-2 text-right font-bold">Open</th>
                      <th className="py-2 text-right font-bold">Resolved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaf1ed]">
                    {data.byCategory.map((row) => (<tr key={row.id}>
                        <td className="py-2.5 font-semibold text-[#0f233a]">{row.name}</td>
                        <td className="py-2.5 text-right">{row.total}</td>
                        <td className="py-2.5 text-right">{row.open}</td>
                        <td className="py-2.5 text-right font-semibold text-[#0b533b]">
                          {row.resolved}
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-[#e0ebe5] bg-white p-6 shadow-xs">
              <h3 className="text-base font-bold text-[#0f233a]">Team Workload Summary</h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#e5eeea] text-[#5d7080]">
                    <tr>
                      <th className="py-2 font-bold">Service Team</th>
                      <th className="py-2 text-right font-bold">Total</th>
                      <th className="py-2 text-right font-bold">Active</th>
                      <th className="py-2 text-right font-bold">Resolved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaf1ed]">
                    {data.byTeam.map((row) => (<tr key={row.id}>
                        <td className="py-2.5 font-semibold text-[#0f233a]">{row.name}</td>
                        <td className="py-2.5 text-right">{row.total}</td>
                        <td className="py-2.5 text-right">{row.active}</td>
                        <td className="py-2.5 text-right font-semibold text-[#0b533b]">
                          {row.resolved}
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-[#e0ebe5] bg-white p-6 shadow-xs">
              <h3 className="text-base font-bold text-[#0f233a]">Role Assignment Distribution</h3>
              <div className="mt-4 divide-y divide-[#eaf1ed] text-xs">
                {data.usersByRole.map((role) => (<div key={role.code} className="flex items-center justify-between py-2.5">
                    <span className="font-semibold text-[#0f233a]">{role.name}</span>
                    <span className="rounded-full bg-[#eef6f1] px-2.5 py-0.5 font-bold text-[#0b533b]">
                      {role.activeAssignments}
                    </span>
                  </div>))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#e0ebe5] bg-white p-6 shadow-xs">
              <h3 className="text-base font-bold text-[#0f233a]">Status & Priority Counts</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#5d7080]">By Status</p>
                  {data.byStatus.map((row) => (<div key={row.status} className="flex justify-between">
                      <span>{formatEnumLabel(row.status)}</span>
                      <span className="font-semibold text-[#0f233a]">{row.count}</span>
                    </div>))}
                </div>
                <div className="space-y-2 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#5d7080]">By Priority</p>
                  {data.byPriority.map((row) => (<div key={row.priority} className="flex justify-between">
                      <span>{formatEnumLabel(row.priority)}</span>
                      <span className="font-semibold text-[#0f233a]">{row.count}</span>
                    </div>))}
                </div>
              </div>
            </section>
          </div>
        </>) : null}
    </div>);
}
