import { useEffect, useState } from 'react';
import { ClipboardList, Eye, Search } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import { EmptyState, ErrorAlert, LoadingState, Modal, PageHeader, PaginationControls, StatusBadge, } from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
const STATUS_OPTIONS = [
    'SUBMITTED',
    'UNDER_REVIEW',
    'AWAITING_INFORMATION',
    'ASSIGNED',
    'IN_PROGRESS',
    'ESCALATED',
    'RESOLVED',
    'CLOSED',
    'REOPENED',
    'REJECTED',
    'CANCELLED',
];
const PRIORITY_OPTIONS = ['HIGH', 'MEDIUM', 'LOW'];
export function AdminRequestsPage() {
    const [requests, setRequests] = useState([]);
    const [categories, setCategories] = useState([]);
    const [teams, setTeams] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: 15,
        total: 0,
        totalPages: 1,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [teamFilter, setTeamFilter] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [page, setPage] = useState(1);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    useEffect(() => {
        let current = true;
        Promise.all([adminApi.listCategories(), adminApi.listTeams()])
            .then(([cats, teamList]) => {
            if (current) {
                setCategories(cats);
                setTeams(teamList);
            }
        })
            .catch(() => {
            // Non-blocking filter metadata load
        });
        return () => {
            current = false;
        };
    }, []);
    useEffect(() => {
        let current = true;
        adminApi.listRequests({
                page,
                pageSize: 15,
                q: search.trim() || undefined,
                status: statusFilter || undefined,
                priority: priorityFilter || undefined,
                categoryId: categoryFilter || undefined,
                teamId: teamFilter || undefined,
                from: fromDate || undefined,
                to: toDate || undefined,
            })
            .then((data) => {
            if (current) {
                setError('');
                setRequests(data.items);
                setPagination(data.pagination);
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
    }, [page, search, statusFilter, priorityFilter, categoryFilter, teamFilter, fromDate, toDate]);
    const openDetail = async (id) => {
        setDetailLoading(true);
        setError('');
        try {
            const item = await adminApi.getRequestDetail(id);
            setDetail(item);
        }
        catch (err) {
            setError(getApiErrorMessage(err));
        }
        finally {
            setDetailLoading(false);
        }
    };
    return (<div className="space-y-6">
      <PageHeader title="Service Requests" description="Read-only administrative monitoring of campus service requests, priorities, team assignments, and history."/>

      {error && <ErrorAlert message={error}/>}

      {/* Search & Filters */}
      <section className="rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"/>
            <input type="search" value={search} onChange={(e) => {
            setLoading(true);
            setError('');
            setSearch(e.target.value);
            setPage(1);
        }} placeholder="Search reference #, title, location, or requester…" aria-label="Search service requests" className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-10 pr-3 text-sm outline-none focus:border-[#0b533b] focus:bg-white"/>
          </div>

          <select value={statusFilter} onChange={(e) => {
            setLoading(true);
            setError('');
            setStatusFilter(e.target.value);
            setPage(1);
        }} aria-label="Filter by status" className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((status) => (<option key={status} value={status}>
                {formatEnumLabel(status)}
              </option>))}
          </select>

          <select value={priorityFilter} onChange={(e) => {
            setLoading(true);
            setError('');
            setPriorityFilter(e.target.value);
            setPage(1);
        }} aria-label="Filter by priority" className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]">
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((priority) => (<option key={priority} value={priority}>
                {formatEnumLabel(priority)}
              </option>))}
          </select>

          <select value={categoryFilter} onChange={(e) => {
            setLoading(true);
            setError('');
            setCategoryFilter(e.target.value);
            setPage(1);
        }} aria-label="Filter by category" className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]">
            <option value="">All categories</option>
            {categories.map((cat) => (<option key={cat.id} value={cat.id}>
                {cat.name}
              </option>))}
          </select>

          <select value={teamFilter} onChange={(e) => {
            setLoading(true);
            setError('');
            setTeamFilter(e.target.value);
            setPage(1);
        }} aria-label="Filter by team" className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]">
            <option value="">All teams</option>
            {teams.map((team) => (<option key={team.id} value={team.id}>
                {team.name}
              </option>))}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-[#4f6272]">
            Submitted from
            <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => {
            setLoading(true);
            setError('');
            setFromDate(e.target.value);
            setPage(1);
        }} className="mt-1 block h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]"/>
          </label>
          <label className="text-xs font-semibold text-[#4f6272]">
            Submitted to
            <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => {
            setLoading(true);
            setError('');
            setToDate(e.target.value);
            setPage(1);
        }} className="mt-1 block h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]"/>
          </label>
          {(fromDate || toDate) && (<button type="button" onClick={() => {
                setLoading(true);
                setFromDate('');
                setToDate('');
                setPage(1);
            }} className="h-10 rounded-xl border border-[#d6e0e6] px-3 text-xs font-semibold text-[#0f233a] hover:bg-slate-50">
              Clear dates
            </button>)}
        </div>
      </section>

      {/* Requests Table */}
      {loading && requests.length === 0 ? (<LoadingState label="Loading campus service requests…"/>) : requests.length === 0 ? (<EmptyState icon={<ClipboardList className="h-6 w-6"/>} title="No service requests found" description="No records in the service_requests table match your current filters. Requests submitted through the requester workflow will appear here."/>) : (<section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-[#e5eeea] bg-[#f8fbf9] text-xs font-bold uppercase tracking-wider text-[#4f6272]">
                <tr>
                  <th className="px-5 py-3.5">Request</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Assigned Team</th>
                  <th className="px-5 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5">Completed</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ed]">
                {requests.map((item) => (<tr key={item.id} className="hover:bg-[#f9fcfa]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#0f233a]">
                        <span className="mr-1.5 font-mono text-xs text-[#0b533b]">
                          {item.referenceNumber}
                        </span>
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5d7080]">
                        {item.requester.fullName} · {item.locationText}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-[#0f233a]">
                      {item.category.name}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={item.priority}/>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={item.status}/>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#3e5263]">
                      <p className="font-medium text-[#0f233a]">
                        {item.currentTeam?.name || 'Unassigned'}
                      </p>
                      {item.currentAssignee && (<p className="text-[#5d7080]">{item.currentAssignee.fullName}</p>)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#5d7080]">
                      {formatDateTime(item.submittedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#5d7080]">
                      {formatDateTime(item.closedAt || item.resolvedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button type="button" onClick={() => void openDetail(item.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#dce8e1] px-2.5 py-1.5 text-xs font-semibold text-[#0f233a] hover:bg-slate-50">
                        <Eye className="h-3.5 w-3.5"/>
                        Inspect
                      </button>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
          <PaginationControls pagination={pagination} onPageChange={(nextPage) => {
            setLoading(true);
            setError('');
            setPage(nextPage);
        }}/>
        </section>)}

      {/* Request Detail Modal */}
      <Modal open={Boolean(detail) || detailLoading} title={detail ? `${detail.referenceNumber} — ${detail.title}` : 'Service Request Details'} subtitle={detail ? `Submitted by ${detail.requester.fullName} (${detail.requester.email})` : undefined} onClose={() => setDetail(null)} maxWidth="max-w-3xl">
        {detailLoading && !detail ? (<LoadingState label="Loading request history…"/>) : detail ? (<div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={detail.status}/>
              <StatusBadge value={detail.priority}/>
              <span className="rounded-full border border-[#dce8e1] bg-[#f8fbf9] px-2.5 py-0.5 text-xs font-semibold text-[#0f233a]">
                {detail.category.name}
              </span>
              {detail.isEscalated && <StatusBadge value="ESCALATED"/>}
            </div>

            <div className="rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5d7080]">
                Description
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-[#0f233a]">
                {detail.description}
              </p>
              <dl className="mt-4 grid gap-3 border-t border-[#e5eeea] pt-3 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-[#5d7080]">Location</dt>
                  <dd className="font-semibold text-[#0f233a]">
                    {detail.campusLocation?.name || detail.locationText}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5d7080]">Submitted At</dt>
                  <dd className="font-semibold text-[#0f233a]">
                    {formatDateTime(detail.submittedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5d7080]">Completed At</dt>
                  <dd className="font-semibold text-[#0f233a]">
                    {formatDateTime(detail.closedAt || detail.resolvedAt)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Status History */}
            <div>
              <h4 className="mb-2 text-sm font-bold text-[#0f233a]">Status History</h4>
              {detail.statusHistory.length === 0 ? (<p className="text-xs text-[#5d7080]">No status transitions recorded.</p>) : (<ul className="divide-y divide-[#eaf1ed] rounded-xl border border-[#e5eeea]">
                  {detail.statusHistory.map((h) => (<li key={h.id} className="px-3.5 py-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0f233a]">
                          {h.fromStatus ? `${formatEnumLabel(h.fromStatus)} → ` : ''}
                          {formatEnumLabel(h.toStatus)}
                        </span>
                        <span className="text-[#6d7f8e]">{formatDateTime(h.changedAt)}</span>
                      </div>
                      <p className="mt-0.5 text-[#5d7080]">
                        By {h.changedByUser.fullName}
                        {h.reason ? ` · ${h.reason}` : ''}
                      </p>
                    </li>))}
                </ul>)}
            </div>

            {/* Assignments */}
            <div>
              <h4 className="mb-2 text-sm font-bold text-[#0f233a]">Assignments</h4>
              {detail.assignments.length === 0 ? (<p className="text-xs text-[#5d7080]">No assignments recorded.</p>) : (<ul className="divide-y divide-[#eaf1ed] rounded-xl border border-[#e5eeea]">
                  {detail.assignments.map((a) => (<li key={a.id} className="px-3.5 py-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0f233a]">
                          {a.serviceTeam?.name || 'Direct Assignment'}
                          {a.assignedToUser ? ` · ${a.assignedToUser.fullName}` : ''}
                        </span>
                        <StatusBadge value={a.status}/>
                      </div>
                      <p className="mt-0.5 text-[#5d7080]">
                        Assigned by {a.assignedByUser.fullName} on {formatDateTime(a.assignedAt)}
                      </p>
                    </li>))}
                </ul>)}
            </div>
          </div>) : null}
      </Modal>
    </div>);
}
