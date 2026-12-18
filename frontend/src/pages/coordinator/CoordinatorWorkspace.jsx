import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardList,
  Clock3,
  Eye,
  MapPin,
  RefreshCw,
  Search,
  UsersRound,
} from 'lucide-react';
import { AssignmentForm } from '@/components/assignments/AssignmentForm';
import { AssignmentHistory } from '@/components/assignments/AssignmentHistory';
import ResolutionReviewPanel from '@/components/resolutions/ResolutionReviewPanel';
import ReportsOverview from '@/components/reports/ReportsOverview';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  Modal,
  StatusBadge,
  SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
import { formatDisplayName } from '@/utils/format';
import { assignmentApi } from '@/services/assignmentApi';
import ActiveNotices from '@/components/notices/ActiveNotices';
import { getApiErrorMessage } from '@/services/api';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import WelcomeBanner from '@/components/dashboard/WelcomeBanner';
import QuickActions from '@/components/dashboard/QuickActions';
import RecentNotificationsCard from '@/components/notifications/RecentNotificationsCard';
import StatCard from '@/components/ui/StatCard';
import Button from '@/components/ui/Button';

const INITIAL_ASSIGNABLE_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'REOPENED'];
const REASSIGNABLE_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'];
const PAGE_SIZE = 100;
const PAGE_BATCH_SIZE = 3;

async function loadRequestsForStatus(status, searchTerm) {
  const params = { status, page: 1, pageSize: PAGE_SIZE };
  if (searchTerm) params.q = searchTerm;

  const firstPage = await assignmentApi.listRequests(params);
  const requests = [...(firstPage?.items ?? [])];
  const totalPages = firstPage?.pagination?.totalPages ?? 1;

  for (let page = 2; page <= totalPages; page += PAGE_BATCH_SIZE) {
    const pageNumbers = Array.from(
      { length: Math.min(PAGE_BATCH_SIZE, totalPages - page + 1) },
      (_value, index) => page + index,
    );
    const pages = await Promise.all(
      pageNumbers.map((pageNumber) =>
        assignmentApi.listRequests({ ...params, page: pageNumber }),
      ),
    );
    requests.push(...pages.flatMap((result) => result?.items ?? []));
  }
  return requests;
}

export function CoordinatorWorkspace({ user, onSignOut }) {
  const [requests, setRequests] = useState([]);
  const [assignedRequests, setAssignedRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignedLoading, setAssignedLoading] = useState(true);
  const [error, setError] = useState('');
  const [assignedError, setAssignedError] = useState('');
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [success, setSuccess] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [requestDetail, setRequestDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailRetry, setDetailRetry] = useState(0);
  const [assignmentContext, setAssignmentContext] = useState(null);

  const queueSeqRef = useRef(0);
  const assignedSeqRef = useRef(0);
  const detailSeqRef = useRef(0);

  useEffect(() => {
    let current = true;
    const seq = ++queueSeqRef.current;
    const timer = window.setTimeout(() => {
      const searchTerm = search.trim();
      Promise.all(
        INITIAL_ASSIGNABLE_STATUSES.map((status) =>
          loadRequestsForStatus(status, searchTerm),
        ),
      )
        .then((groups) => {
          if (!current || seq !== queueSeqRef.current) return;
          const uniqueRequests = new Map(
            groups.flat().map((request) => [request.id, request]),
          );
          const orderedRequests = [...uniqueRequests.values()].sort(
            (a, b) =>
              new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
          );
          setRequests(orderedRequests);
          setError('');
        })
        .catch((loadError) => {
          if (!current || seq !== queueSeqRef.current) return;
          setError(getApiErrorMessage(loadError));
        })
        .finally(() => {
          if (current && seq === queueSeqRef.current) setLoading(false);
        });
    }, search ? 250 : 0);

    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [search, refreshKey]);

  useEffect(() => {
    let current = true;
    const seq = ++assignedSeqRef.current;
    const timer = window.setTimeout(() => {
      Promise.all(
        REASSIGNABLE_STATUSES.map((status) =>
          loadRequestsForStatus(status, search.trim()),
        ),
      )
        .then((groups) => {
          if (!current || seq !== assignedSeqRef.current) return;
          const uniqueRequests = new Map(
            groups.flat().map((request) => [request.id, request]),
          );
          const orderedRequests = [...uniqueRequests.values()].sort(
            (a, b) =>
              new Date(b.lastActivityAt || b.submittedAt).getTime() -
              new Date(a.lastActivityAt || a.submittedAt).getTime(),
          );
          setAssignedRequests(orderedRequests);
          setAssignedError('');
        })
        .catch((loadError) => {
          if (!current || seq !== assignedSeqRef.current) return;
          setAssignedError(getApiErrorMessage(loadError));
        })
        .finally(() => {
          if (current && seq === assignedSeqRef.current) setAssignedLoading(false);
        });
    }, search ? 250 : 0);

    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [search, refreshKey]);

  useEffect(() => {
    if (!selectedRequest) return undefined;

    let current = true;
    const seq = ++detailSeqRef.current;
    assignmentApi
      .getRequestDetail(selectedRequest.id)
      .then((detail) => {
        if (current && seq === detailSeqRef.current) setRequestDetail(detail);
      })
      .catch((detailLoadError) => {
        if (current && seq === detailSeqRef.current) {
          setDetailError(getApiErrorMessage(detailLoadError));
        }
      })
      .finally(() => {
        if (current && seq === detailSeqRef.current) setDetailLoading(false);
      });

    return () => {
      current = false;
    };
  }, [selectedRequest, detailRetry]);

  const closeDetails = useCallback(() => {
    detailSeqRef.current += 1;
    setSelectedRequest(null);
  }, []);

  const restoreRequestDetails = (request) => {
    if (!request) return;
    detailSeqRef.current += 1;
    setSelectedRequest(request);
    setRequestDetail(null);
    setDetailError('');
    setDetailLoading(true);
    setDetailRetry(0);
  };

  const closeAssignment = () => {
    const context = assignmentContext;
    setAssignmentContext(null);
    if (context?.mode === 'reassign') restoreRequestDetails(context.queueRequest);
  };

  const handleAssignmentComplete = (assignment) => {
    const context = assignmentContext;
    const isReassignment = context?.mode === 'reassign';
    const assignedName = assignment.assignedToUser?.fullName;
    const referenceNumber = context?.request?.referenceNumber || 'Request';
    setSuccess(
      isReassignment
        ? assignedName
          ? `${referenceNumber} was reassigned to ${assignedName}.`
          : `${referenceNumber} was reassigned successfully.`
        : assignedName
          ? `${referenceNumber} was assigned to ${assignedName}.`
          : `${referenceNumber} was assigned successfully.`,
    );
    setLoading(true);
    setAssignedLoading(true);
    setError('');
    setAssignedError('');
    setAssignmentContext(null);
    setSelectedRequest(null);
    setRequestDetail(null);
    if (isReassignment && context.queueRequest) {
      restoreRequestDetails({
        ...context.queueRequest,
        assignmentState: 'ACTIVE',
        assignmentSummary: assignment,
      });
    }
    setRefreshKey((value) => value + 1);
  };

  const openRequestDetails = (request) => {
    detailSeqRef.current += 1;
    setSelectedRequest(request);
    setRequestDetail(null);
    setDetailError('');
    setDetailLoading(true);
    setDetailRetry(0);
  };

  const retryRequestDetails = () => {
    detailSeqRef.current += 1;
    setRequestDetail(null);
    setDetailError('');
    setDetailLoading(true);
    setDetailRetry((value) => value + 1);
  };

  const openReassignment = (request, previousAssignment, queueRequest) => {
    setAssignmentContext({
      request,
      mode: 'reassign',
      previousAssignment,
      queueRequest,
    });
    setSelectedRequest(null);
    setRequestDetail(null);
  };

  const submittedCount = requests.filter((r) => r.status === 'SUBMITTED').length;
  const reviewOrReopenedCount = requests.filter((r) =>
    ['UNDER_REVIEW', 'REOPENED'].includes(r.status),
  ).length;
  const declinedCount = assignedRequests.filter(
    (r) => r.assignmentState === 'DECLINED',
  ).length;
  const priorityQueue = [
    ...assignedRequests.filter((r) => r.assignmentState === 'DECLINED'),
    ...requests,
  ].slice(0, 5);

  const refreshQueue = () => {
    setSuccess('');
    setLoading(true);
    setAssignedLoading(true);
    setError('');
    setAssignedError('');
    setRefreshKey((value) => value + 1);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setSuccess('');
    setError('');
    setLoading(true);
    setAssignedError('');
    setAssignedLoading(true);
  };

  return (
    <RoleWorkspaceLayout
      eyebrow="Service operations"
      title="Coordinator workspace"
      subtitle="Review, assign and coordinate campus service requests"
      navItems={[
        { href: '#overview', label: 'Dashboard' },
        { href: '#awaiting-assignment', label: 'Awaiting Assignment' },
        { href: '#assigned-work', label: 'Assigned Work' },
        { href: '#reports', label: 'Reports' },
        { href: '/notifications', label: 'Notifications' },
        { href: '/profile', label: 'My Profile' },
        { href: '/settings', label: 'Settings' },
      ]}
      searchValue={search}
      onSearchChange={handleSearchChange}
      searchPlaceholder="Search coordinator queue"
    >
      <main
        id="overview"
        className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-9 lg:px-8"
      >
        <WelcomeBanner
          eyebrow="Service operations"
          title={`Welcome, ${formatDisplayName(user?.fullName) || 'Coordinator'}`}
          description="Review incoming campus service requests and connect each one with an eligible team and technician."
          actions={
            <>
              <a
                href="#awaiting-assignment"
                className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
              >
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                Review queue ({requests.length})
              </a>
              <Button
                variant="banner"
                icon={RefreshCw}
                onClick={refreshQueue}
                disabled={loading || assignedLoading}
                className="btn-press"
              >
                {loading || assignedLoading ? 'Refreshing...' : 'Refresh queue'}
              </Button>
            </>
          }
        />

        <div id="quick-actions" className="scroll-mt-24">
          <QuickActions
            actions={[
              {
                label: 'Awaiting assignment',
                description: 'Triage and assign incoming campus requests',
                icon: ClipboardList,
                to: '#awaiting-assignment',
              },
              {
                label: 'Assigned & active work',
                description: 'Monitor progress and handle declined tasks',
                icon: UsersRound,
                to: '#assigned-work',
              },
              {
                label: 'Coordination reports',
                description: 'Review assignment and resolution metrics',
                icon: BarChart3,
                to: '#reports',
              },
              {
                label: 'Notifications',
                description: 'Check assignment and clarification updates',
                icon: Bell,
                to: '/notifications',
              },
            ]}
          />
        </div>

        <ActiveNotices />
        {success && (
          <div className="inu-notif-enter">
            <SuccessBanner message={success} onDismiss={() => setSuccess('')} />
          </div>
        )}
        {error && (
          <div className="inu-notif-enter">
            <ErrorAlert message={error} />
          </div>
        )}

        <section
          aria-label="Coordinator workload summary"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:inu-notif-enter [&>*]:tabular-nums"
        >
          <StatCard
            label="Submitted Queue"
            value={loading ? 'â€”' : submittedCount}
            hint="New requests awaiting initial triage"
            icon={ClipboardList}
            tone="amber"
          />
          <StatCard
            label="Review & Reopened"
            value={loading ? 'â€”' : reviewOrReopenedCount}
            hint="Under review or returned for reassignment"
            icon={Clock3}
            tone="sky"
          />
          <StatCard
            label="Active Assigned"
            value={assignedLoading ? 'â€”' : assignedRequests.length}
            hint="Assigned, in progress, or escalated"
            icon={UsersRound}
            tone="green"
          />
          <StatCard
            label="Declined Tasks"
            value={assignedLoading ? 'â€”' : declinedCount}
            hint="Declined by technician; needs reassignment"
            icon={AlertTriangle}
            tone="rose"
          />
        </section>

        <div className="grid gap-5 xl:grid-cols-[1.55fr_0.75fr]">
          <section className="surface-card min-w-0 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-[#10233F]">Priority Dispatch Queue</h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Declined assignments and newest incoming service requests
                </p>
              </div>
              <a href="#awaiting-assignment" className="link text-xs">
                View All
              </a>
            </div>
            {(loading || assignedLoading) && priorityQueue.length === 0 ? (
              <LoadingState label="Loading priority queue..." />
            ) : priorityQueue.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" />}
                title="Dispatch queue is clear"
                description="All incoming and reassigned requests have been handled."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[620px] text-xs">
                  <thead>
                    <tr>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3">Request</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priorityQueue.map((request) => (
                      <tr key={request.id} className="text-[#10233F]">
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#064E3B]">
                          {request.referenceNumber}
                        </td>
                        <td className="max-w-[190px] px-5 py-3">
                          <p className="truncate font-semibold">{request.title}</p>
                          <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                            {request.requester?.fullName || 'Campus user'}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-[#64748B]">
                          {request.category?.name || 'Uncategorized'}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge
                            value={request.priority}
                            label={formatEnumLabel(request.priority)}
                          />
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge
                            value={
                              request.assignmentState === 'DECLINED'
                                ? 'DECLINED'
                                : request.status
                            }
                            label={
                              request.assignmentState === 'DECLINED'
                                ? 'Declined'
                                : formatEnumLabel(request.status)
                            }
                          />
                        </td>
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() => openRequestDetails(request)}
                            className="btn-press inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#DCE5E0] bg-white px-2.5 py-1.5 font-semibold text-[#064E3B] transition hover:bg-[#EAF5EF]"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <RecentNotificationsCard
            autoLoad
            refreshKey={refreshKey}
            description="Assignment and resolution updates"
            activityTitle="Queue Breakdown"
            activityContent={
              <ul className="space-y-2 tabular-nums">
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Submitted</span>
                  <span className="font-bold text-[#10233F]">{submittedCount}</span>
                </li>
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Under review / Reopened</span>
                  <span className="font-bold text-[#10233F]">{reviewOrReopenedCount}</span>
                </li>
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Declined needing reassignment</span>
                  <span className="font-bold text-rose-700">{declinedCount}</span>
                </li>
              </ul>
            }
          />
        </div>

        <section
          id="awaiting-assignment"
          className="surface-card scroll-mt-24 overflow-hidden"
        >
          {loading && requests.length > 0 && (
            <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
          )}
          <div className="flex flex-col gap-4 border-b border-[#eaf1ed] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="text-lg font-bold text-[#0f233a]">
                Awaiting initial assignment
              </h2>
              <p className="mt-1 text-xs text-[#5d7080]">
                Submitted, under review, and reopened requests are eligible for initial
                assignment.
              </p>
            </div>
            <label className="relative block w-full sm:max-w-sm">
              <span className="sr-only">Search requests</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                maxLength={120}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Search reference, title, or location"
                className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pr-3 pl-10 text-sm text-[#10233F] outline-none transition focus:border-[#0b533b] focus:bg-white focus:ring-2 focus:ring-[#0b533b]/15"
              />
            </label>
          </div>

          {loading && requests.length === 0 ? (
            <div className="p-4 sm:p-5">
              <LoadingState label="Loading requests awaiting assignment..." />
            </div>
          ) : requests.length === 0 && !error ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" />}
                title={
                  search.trim()
                    ? 'No matching requests'
                    : 'No requests awaiting assignment'
                }
                description={
                  search.trim()
                    ? 'Try another reference, title, or location.'
                    : 'There are currently no submitted, under review, or reopened requests in the queue.'
                }
              />
            </div>
          ) : requests.length > 0 ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {requests.map((request) => (
                <article
                  key={request.id}
                  className="surface-card-interactive inu-notif-enter flex min-w-0 flex-col p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      value={request.status}
                      label={formatEnumLabel(request.status)}
                    />
                    <StatusBadge
                      value={request.priority}
                      label={formatEnumLabel(request.priority)}
                    />
                  </div>
                  <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">
                    {request.referenceNumber}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-base font-bold text-[#0f233a]">
                    {request.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#4f6272]">
                    {request.category?.name || 'Uncategorized request'}
                  </p>
                  <div className="mt-4 space-y-2 border-t border-[#eaf1ed] pt-3 text-xs text-[#5d7080]">
                    <p className="flex items-start gap-2">
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]"
                        aria-hidden="true"
                      />
                      <span>{request.campusLocation?.name || request.locationText}</span>
                    </p>
                    <p className="flex items-start gap-2 tabular-nums">
                      <CalendarDays
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]"
                        aria-hidden="true"
                      />
                      <span>Submitted {formatDateTime(request.submittedAt)}</span>
                    </p>
                    <p className="truncate">
                      Requested by {request.requester?.fullName || 'Campus user'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRequestDetails(request)}
                    className="btn-press mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d6e0e6] bg-white px-3 py-2 text-sm font-semibold text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1] hover:text-[#0b533b]"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Review request
                  </button>
                </article>
              ))}
            </div>
          ) : null}
        </section>

        <section
          id="assigned-work"
          className="surface-card scroll-mt-24 overflow-hidden"
        >
          {assignedLoading && assignedRequests.length > 0 && (
            <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
          )}
          <div className="flex flex-col gap-2 border-b border-[#eaf1ed] p-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
            <div>
              <h2 className="text-lg font-bold text-[#0f233a]">
                Assigned and active work
              </h2>
              <p className="mt-1 text-xs text-[#5d7080]">
                Review current assignments, declined technicians, and other requests that
                may need reassignment.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#5d7080] tabular-nums">
              {assignedRequests.length} request
              {assignedRequests.length === 1 ? '' : 's'}
            </span>
          </div>

          {assignedError && (
            <div className="space-y-3 p-4 sm:p-5">
              <ErrorAlert message={assignedError} />
              <button
                type="button"
                onClick={() => {
                  setAssignedError('');
                  setAssignedLoading(true);
                  setRefreshKey((value) => value + 1);
                }}
                className="btn-press rounded-lg border border-[#d6e0e6] bg-white px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
              >
                Retry assigned requests
              </button>
            </div>
          )}

          {assignedLoading && assignedRequests.length === 0 ? (
            <div className="p-4 sm:p-5">
              <LoadingState label="Loading assigned requests..." />
            </div>
          ) : assignedRequests.length === 0 && !assignedError ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" />}
                title={
                  search.trim()
                    ? 'No matching assigned work'
                    : 'No assigned or active work'
                }
                description={
                  search.trim()
                    ? 'Try another reference, title, or location.'
                    : 'Requests will appear here after assignment or when work becomes active.'
                }
              />
            </div>
          ) : assignedRequests.length > 0 ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {assignedRequests.map((request) => {
                const summary = request.assignmentSummary;
                const isDeclined = request.assignmentState === 'DECLINED';
                const isActive = request.assignmentState === 'ACTIVE';
                const assignmentStateLabel = isDeclined
                  ? 'Technician declined'
                  : isActive
                    ? 'Active technician'
                    : request.assignmentState === 'OTHER'
                      ? 'Historical assignment only'
                      : 'No assignment record';
                const assignmentStateClass = isDeclined
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700';

                return (
                  <article
                    key={request.id}
                    className={`surface-card-interactive inu-notif-enter flex min-w-0 flex-col p-4 ${
                      isDeclined ? 'border-amber-200 bg-amber-50/40' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        value={request.status}
                        label={formatEnumLabel(request.status)}
                      />
                      <StatusBadge
                        value={request.priority}
                        label={formatEnumLabel(request.priority)}
                      />
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${assignmentStateClass}`}
                      >
                        {assignmentStateLabel}
                      </span>
                    </div>
                    <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">
                      {request.referenceNumber}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-base font-bold text-[#0f233a]">
                      {request.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#5d7080]">
                      Assignee:{' '}
                      <span className="font-semibold text-[#0f233a]">
                        {summary?.assignedToUser?.fullName || 'Unassigned'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => openRequestDetails(request)}
                      className="btn-press mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d6e0e6] bg-white px-3 py-2 text-sm font-semibold text-[#0f233a] transition hover:border-[#0b533b]/40 hover:bg-[#edf6f1] hover:text-[#0b533b]"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      Review request
                    </button>
                  </article>
                );
              })}
            </div>
          ) : null}
        </section>

        {/* Keep your existing #reports (ReportsOverview) and Modal sections below */}
      </main>
    </RoleWorkspaceLayout>
  );
}