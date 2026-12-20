import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Eye,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PaginationControls,
  StatusBadge,
} from '@/components/admin/AdminUi';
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
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailSeqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let current = true;
    Promise.all([adminApi.listCategories(), adminApi.listTeams()])
      .then(([cats, teamList]) => {
        if (current) {
          setCategories(Array.isArray(cats) ? cats : []);
          setTeams(Array.isArray(teamList) ? teamList : []);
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
    adminApi
      .listRequests({
        page,
        pageSize: 15,
        q: debouncedSearch || undefined,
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
          setRequests(Array.isArray(data?.items) ? data.items : []);
          if (data?.pagination) setPagination(data.pagination);
        }
      })
      .catch((err) => {
        if (current) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [
    page,
    debouncedSearch,
    statusFilter,
    priorityFilter,
    categoryFilter,
    teamFilter,
    fromDate,
    toDate,
  ]);

  const activeFilterCount = useMemo(
    () =>
      [
        search.trim(),
        statusFilter,
        priorityFilter,
        categoryFilter,
        teamFilter,
        fromDate,
        toDate,
      ].filter(Boolean).length,
    [search, statusFilter, priorityFilter, categoryFilter, teamFilter, fromDate, toDate],
  );

  const beginReload = () => {
    setLoading(true);
    setError('');
  };

  const resetAllFilters = () => {
    setLoading(true);
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('');
    setTeamFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
    setError('');
  };

  const openDetail = async (id) => {
    const seq = ++detailSeqRef.current;
    setDetail(null);
    setDetailLoading(true);
    setError('');
    try {
      const item = await adminApi.getRequestDetail(id);
      if (seq === detailSeqRef.current) {
        setDetail(item);
      }
    } catch (err) {
      if (seq === detailSeqRef.current) {
        setError(getApiErrorMessage(err));
      }
    } finally {
      if (seq === detailSeqRef.current) {
        setDetailLoading(false);
      }
    }
  };

  const closeDetail = () => {
    detailSeqRef.current += 1;
    setDetailLoading(false);
    setDetail(null);
  };

  const controlClasses =
    'h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-2 focus:ring-[#0b533b]/15';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Requests"
        description="Read-only administrative monitoring of campus service requests, priorities, team assignments, and history."
      />

      {error && (
        <div className="inu-notif-enter">
          <ErrorAlert message={error} />
        </div>
      )}

      {/* Search & Filters */}
      <section aria-label="Service request filters" className="surface-card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4f6272]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#0b533b]" aria-hidden="true" />
            Filter Requests
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[#e3f1e9] px-2 py-0.5 text-[10px] font-bold text-[#0b533b] tabular-nums">
                {activeFilterCount} active
              </span>
            )}
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#0b533b] transition hover:bg-[#edf6f1]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset all
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr_1fr_1fr]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                beginReload();
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search reference #, title, location, or requester…"
              aria-label="Search service requests"
              className={`${controlClasses} pl-10 pr-3`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              beginReload();
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className={controlClasses}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {formatEnumLabel(status)}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              beginReload();
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by priority"
            className={controlClasses}
          >
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((priority) => (
              <option key={priority} value={priority}>
                {formatEnumLabel(priority)}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              beginReload();
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className={controlClasses}
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={teamFilter}
            onChange={(e) => {
              beginReload();
              setTeamFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by team"
            className={controlClasses}
          >
            <option value="">All teams</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-[#eef3f1] pt-3">
          <label className="field-label text-xs text-[#4f6272]">
            Submitted from
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => {
                beginReload();
                setFromDate(e.target.value);
                setPage(1);
              }}
              className={`mt-1 block w-auto ${controlClasses}`}
            />
          </label>
          <label className="field-label text-xs text-[#4f6272]">
            Submitted to
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => {
                beginReload();
                setToDate(e.target.value);
                setPage(1);
              }}
              className={`mt-1 block w-auto ${controlClasses}`}
            />
          </label>
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                beginReload();
                setFromDate('');
                setToDate('');
                setPage(1);
              }}
              className="btn-press h-10 rounded-xl border border-[#d6e0e6] px-3 text-xs font-semibold text-[#0f233a] transition hover:bg-[#f4f7f6]"
            >
              Clear dates
            </button>
          )}
        </div>
      </section>

      {/* Requests Table */}
      {loading && requests.length === 0 ? (
        <LoadingState label="Loading campus service requests…" />
      ) : requests.length === 0 ? (
        <div className="inu-notif-enter">
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="No Service Requests Yet"
            description="Service requests submitted through INU CampServe will appear here."
          />
        </div>
      ) : (
        <section className="surface-card inu-notif-enter overflow-hidden">
          {loading && (
            <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
          )}
          <div
            className={`overflow-x-auto transition-opacity duration-150 ${
              loading ? 'opacity-70' : 'opacity-100'
            }`}
          >
            <table className="table-shell min-w-[920px]">
              <thead>
                <tr>
                  <th className="px-5 py-3.5">Request ID</th>
                  <th className="px-5 py-3.5">Service Category</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Assigned Team</th>
                  <th className="px-5 py-3.5">Submission Date</th>
                  <th className="px-5 py-3.5">Completed</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-[#0b533b]">
                        {item.referenceNumber}
                      </p>
                      <p className="mt-0.5 max-w-[220px] truncate text-xs text-[#5d7080]">
                        {item.title}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-[#0f233a]">
                      {item.category?.name || 'Uncategorized'}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#3e5263]">
                      <p className="font-medium text-[#0f233a]">
                        {item.currentTeam?.name || 'Unassigned'}
                      </p>
                      {item.currentAssignee && (
                        <p className="text-[#5d7080]">{item.currentAssignee.fullName}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#5d7080] tabular-nums">
                      {formatDateTime(item.submittedAt)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#5d7080] tabular-nums">
                      {item.status === 'RESOLVED' || item.status === 'CLOSED'
                        ? formatDateTime(item.closedAt || item.resolvedAt) || '—'
                        : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetail(item.id)}
                        className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#dce8e1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1] hover:text-[#0b533b]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            pagination={pagination}
            onPageChange={(nextPage) => {
              beginReload();
              setPage(nextPage);
            }}
          />
        </section>
      )}

      {/* Request Detail Modal */}
      <Modal
        open={Boolean(detail) || detailLoading}
        title={
          detail
            ? `${detail.referenceNumber} — ${detail.title}`
            : 'Service Request Details'
        }
        subtitle={
          detail
            ? `Submitted by ${detail.requester?.fullName || 'Unknown'} (${detail.requester?.email || '—'})`
            : undefined
        }
        onClose={closeDetail}
        maxWidth="max-w-3xl"
      >
        {detailLoading && !detail ? (
          <LoadingState label="Loading request history…" />
        ) : detail ? (
          <div className="inu-notif-enter space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={detail.status} />
              <StatusBadge value={detail.priority} />
              <span className="rounded-full border border-[#dce8e1] bg-[#f8fbf9] px-2.5 py-0.5 text-xs font-semibold text-[#0f233a]">
                {detail.category?.name || 'Uncategorized'}
              </span>
              {detail.isEscalated && <StatusBadge value="ESCALATED" />}
            </div>

            <div className="rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5d7080]">
                Description
              </p>
              <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[#0f233a]">
                {detail.description}
              </p>
              <dl className="mt-4 grid gap-3 border-t border-[#e5eeea] pt-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-[#e5eeea]">
                  <dt className="text-[#5d7080]">Location</dt>
                  <dd className="mt-0.5 font-semibold text-[#0f233a]">
                    {detail.campusLocation?.name || detail.locationText}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-[#e5eeea]">
                  <dt className="text-[#5d7080]">Submitted At</dt>
                  <dd className="mt-0.5 font-semibold text-[#0f233a] tabular-nums">
                    {formatDateTime(detail.submittedAt)}
                  </dd>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-[#e5eeea]">
                  <dt className="text-[#5d7080]">Completed At</dt>
                  <dd className="mt-0.5 font-semibold text-[#0f233a] tabular-nums">
                    {formatDateTime(detail.closedAt || detail.resolvedAt)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Status History */}
            <div>
              <h4 className="mb-2.5 text-sm font-bold text-[#0f233a]">Status History</h4>
              {!detail.statusHistory?.length ? (
                <p className="text-xs text-[#5d7080]">No status transitions recorded.</p>
              ) : (
                <ol className="space-y-0 rounded-xl border border-[#e5eeea] bg-white p-4">
                  {detail.statusHistory.map((h, idx) => {
                    const isLast = idx === detail.statusHistory.length - 1;
                    return (
                      <li
                        key={h.id}
                        className={`relative grid grid-cols-[16px_1fr] gap-3 text-xs ${
                          isLast ? '' : 'pb-4'
                        }`}
                      >
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="absolute top-4 bottom-0 left-[7px] w-px bg-[#dce8e2]"
                          />
                        )}
                        <span className="relative z-10 mt-1 h-3.5 w-3.5 rounded-full border-2 border-[#0b533b] bg-[#edf6f1]" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#0f233a]">
                              {h.fromStatus ? `${formatEnumLabel(h.fromStatus)} → ` : ''}
                              {formatEnumLabel(h.toStatus)}
                            </span>
                            <span className="text-[#6d7f8e] tabular-nums">
                              {formatDateTime(h.changedAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#5d7080]">
                            By {h.changedByUser?.fullName || 'System'}
                            {h.reason ? ` · ${h.reason}` : ''}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Assignments */}
            <div>
              <h4 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-[#0f233a]">
                <UserCheck className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
                Assignments
              </h4>
              {!detail.assignments?.length ? (
                <p className="text-xs text-[#5d7080]">No assignments recorded.</p>
              ) : (
                <ul className="divide-y divide-[#eaf1ed] rounded-xl border border-[#e5eeea] bg-white">
                  {detail.assignments.map((a) => (
                    <li key={a.id} className="px-4 py-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0f233a]">
                          {a.serviceTeam?.name || 'Direct Assignment'}
                          {a.assignedToUser ? ` · ${a.assignedToUser.fullName}` : ''}
                        </span>
                        <StatusBadge value={a.status} />
                      </div>
                      <p className="mt-1 text-[#5d7080] tabular-nums">
                        Assigned by {a.assignedByUser?.fullName || 'System'} on{' '}
                        {formatDateTime(a.assignedAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}