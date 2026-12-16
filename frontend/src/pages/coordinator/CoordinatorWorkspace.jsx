import { useCallback, useEffect, useState } from 'react';
import {
    CalendarDays,
    ClipboardList,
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
import { assignmentApi } from '@/services/assignmentApi';
import NotificationBell from '@/components/notifications/NotificationBell';
import ActiveNotices from '@/components/notices/ActiveNotices';
import { getApiErrorMessage } from '@/services/api';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';

const INITIAL_ASSIGNABLE_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'REOPENED'];
const REASSIGNABLE_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'];
const PAGE_SIZE = 100;
const PAGE_BATCH_SIZE = 3;

async function loadRequestsForStatus(status, searchTerm) {
    const params = { status, page: 1, pageSize: PAGE_SIZE };
    if (searchTerm)
        params.q = searchTerm;

    const firstPage = await assignmentApi.listRequests(params);
    const requests = [...firstPage.items];
    for (let page = 2; page <= firstPage.pagination.totalPages; page += PAGE_BATCH_SIZE) {
        const pageNumbers = Array.from(
            { length: Math.min(PAGE_BATCH_SIZE, firstPage.pagination.totalPages - page + 1) },
            (_value, index) => page + index,
        );
        const pages = await Promise.all(pageNumbers.map((pageNumber) =>
            assignmentApi.listRequests({ ...params, page: pageNumber }),
        ));
        requests.push(...pages.flatMap((result) => result.items));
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

    useEffect(() => {
        let current = true;
        const timer = window.setTimeout(() => {
            const searchTerm = search.trim();
            Promise.all(INITIAL_ASSIGNABLE_STATUSES.map((status) =>
                loadRequestsForStatus(status, searchTerm),
            ))
                .then((groups) => {
                    if (!current)
                        return;
                    const uniqueRequests = new Map(
                        groups.flat().map((request) => [request.id, request]),
                    );
                    const orderedRequests = [...uniqueRequests.values()].sort(
                        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
                    );
                    setRequests(orderedRequests);
                    setError('');
                })
                .catch((loadError) => {
                    if (current)
                        setError(getApiErrorMessage(loadError));
                })
                .finally(() => {
                    if (current)
                        setLoading(false);
                });
        }, search ? 250 : 0);

        return () => {
            current = false;
            window.clearTimeout(timer);
        };
    }, [search, refreshKey]);

    useEffect(() => {
        let current = true;
        const timer = window.setTimeout(() => {
            Promise.all(REASSIGNABLE_STATUSES.map((status) =>
                loadRequestsForStatus(status, search.trim()),
            ))
                .then((groups) => {
                    if (!current)
                        return;
                    const uniqueRequests = new Map(
                        groups.flat().map((request) => [request.id, request]),
                    );
                    const orderedRequests = [...uniqueRequests.values()].sort(
                        (a, b) => new Date(b.lastActivityAt || b.submittedAt).getTime() -
                            new Date(a.lastActivityAt || a.submittedAt).getTime(),
                    );
                    setAssignedRequests(orderedRequests);
                    setAssignedError('');
                })
                .catch((loadError) => {
                    if (current)
                        setAssignedError(getApiErrorMessage(loadError));
                })
                .finally(() => {
                    if (current)
                        setAssignedLoading(false);
                });
        }, search ? 250 : 0);

        return () => {
            current = false;
            window.clearTimeout(timer);
        };
    }, [search, refreshKey]);

    useEffect(() => {
        if (!selectedRequest)
            return undefined;

        let current = true;
        assignmentApi.getRequestDetail(selectedRequest.id)
            .then((detail) => {
                if (current)
                    setRequestDetail(detail);
            })
            .catch((detailLoadError) => {
                if (current)
                    setDetailError(getApiErrorMessage(detailLoadError));
            })
            .finally(() => {
                if (current)
                    setDetailLoading(false);
            });
        return () => {
            current = false;
        };
    }, [selectedRequest, detailRetry]);

    const closeDetails = useCallback(() => setSelectedRequest(null), []);
    const restoreRequestDetails = (request) => {
        if (!request)
            return;
        setSelectedRequest(request);
        setRequestDetail(null);
        setDetailError('');
        setDetailLoading(true);
        setDetailRetry(0);
    };
    const closeAssignment = () => {
        const context = assignmentContext;
        setAssignmentContext(null);
        if (context?.mode === 'reassign')
            restoreRequestDetails(context.queueRequest);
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
        setSelectedRequest(request);
        setRequestDetail(null);
        setDetailError('');
        setDetailLoading(true);
        setDetailRetry(0);
    };

    const retryRequestDetails = () => {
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

    const statusCounts = INITIAL_ASSIGNABLE_STATUSES.map((status) => ({
        status,
        count: requests.filter((request) => request.status === status).length,
    }));

    return (
        <RoleWorkspaceLayout
            eyebrow="Service operations"
            title="Coordinator workspace"
            subtitle="Review, assign and coordinate campus service requests"
            navItems={[
                { href: '#overview', label: 'Dashboard' },
                { href: '#awaiting-assignment', label: 'Awaiting Assignment' },
                { href: '#assigned-work', label: 'Assigned Work' },
                { href: '/notifications', label: 'Notifications' },
                { href: '/profile', label: 'Profile' },
                { href: '/profile#account-settings', label: 'Settings' },
            ]}
            searchPlaceholder="Search coordinator queue"
        >
            <main id="overview" className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
                <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0b533b]">Service operations</p>
                        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f233a] sm:text-3xl">
                            Coordinator workspace
                        </h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#586b7c]">
                            Review incoming campus service requests and connect each one with an eligible team and technician.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setSuccess('');
                            setLoading(true);
                            setAssignedLoading(true);
                            setError('');
                            setAssignedError('');
                            setRefreshKey((value) => value + 1);
                        }}
                        disabled={loading || assignedLoading}
                        className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#d6e0e6] bg-white px-4 py-2.5 text-sm font-semibold text-[#0f233a] shadow-sm hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 sm:self-auto"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading || assignedLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                        {loading || assignedLoading ? 'Refreshing...' : 'Refresh queue'}
                    </button>
                </section>

                <div className="mb-3 flex justify-end"><NotificationBell /></div>
<ActiveNotices className="mb-4" />
{success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}
                {error && <ErrorAlert message={error} />}

                <section aria-label="Initial assignment request totals" className="grid gap-3 sm:grid-cols-3">
                    {statusCounts.map(({ status, count }) => (
                        <article key={status} className="flex items-center justify-between rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-sm">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">
                                    {formatEnumLabel(status)}
                                </p>
                                <p className="mt-1 text-2xl font-bold text-[#0f233a]">{count}</p>
                            </div>
                            <StatusBadge value={status} label={formatEnumLabel(status)} />
                        </article>
                    ))}
                </section>

                <section id="awaiting-assignment" className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-sm">
                    <div className="flex flex-col gap-4 border-b border-[#eaf1ed] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                        <div>
                            <h2 className="text-lg font-bold text-[#0f233a]">Awaiting initial assignment</h2>
                            <p className="mt-1 text-xs text-[#5d7080]">
                                Submitted, under review, and reopened requests are eligible for initial assignment.
                            </p>
                        </div>
                        <label className="relative block w-full sm:max-w-sm">
                            <span className="sr-only">Search requests</span>
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]" aria-hidden="true" />
                            <input
                                type="search"
                                value={search}
                                maxLength={120}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setSuccess('');
                                    setError('');
                                    setLoading(true);
                                    setAssignedError('');
                                    setAssignedLoading(true);
                                }}
                                placeholder="Search reference, title, or location"
                                className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-10 pr-3 text-sm outline-none focus:border-[#0b533b] focus:bg-white"
                            />
                        </label>
                    </div>

                    {loading && requests.length === 0 ? (
                        <div className="p-4 sm:p-5"><LoadingState label="Loading requests awaiting assignment..." /></div>
                    ) : requests.length === 0 && !error ? (
                        <div className="p-4 sm:p-5">
                            <EmptyState
                                icon={<ClipboardList className="h-6 w-6" />}
                                title={search.trim() ? 'No matching requests' : 'No requests awaiting assignment'}
                                description={search.trim()
                                    ? 'Try another reference, title, or location.'
                                    : 'There are currently no submitted, under review, or reopened requests in the queue.'}
                            />
                        </div>
                    ) : requests.length > 0 ? (
                        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
                            {requests.map((request) => (
                                <article key={request.id} className="flex min-w-0 flex-col rounded-xl border border-[#e5eeea] bg-white p-4 transition hover:border-[#b8d2c4] hover:shadow-sm">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <StatusBadge value={request.status} label={formatEnumLabel(request.status)} />
                                        <StatusBadge value={request.priority} label={formatEnumLabel(request.priority)} />
                                    </div>
                                    <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">{request.referenceNumber}</p>
                                    <h3 className="mt-1 line-clamp-2 text-base font-bold text-[#0f233a]">{request.title}</h3>
                                    <p className="mt-2 text-sm text-[#4f6272]">{request.category?.name || 'Uncategorized request'}</p>
                                    <div className="mt-4 space-y-2 border-t border-[#eaf1ed] pt-3 text-xs text-[#5d7080]">
                                        <p className="flex items-start gap-2">
                                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
                                            <span>{request.campusLocation?.name || request.locationText}</span>
                                        </p>
                                        <p className="flex items-start gap-2">
                                            <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
                                            <span>Submitted {formatDateTime(request.submittedAt)}</span>
                                        </p>
                                        <p className="truncate">Requested by {request.requester?.fullName || 'Campus user'}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openRequestDetails(request)}
                                        className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d6e0e6] px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-[#f8fbf9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b533b]"
                                    >
                                        <Eye className="h-4 w-4" aria-hidden="true" />
                                        Review request
                                    </button>
                                </article>
                            ))}
                        </div>
                    ) : null}
                    {loading && requests.length > 0 && (
                        <p role="status" className="border-t border-[#eaf1ed] px-5 py-3 text-xs text-[#5d7080]">
                            Refreshing request queue...
                        </p>
                    )}
                </section>

                <section id="assigned-work" className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-sm">
                    <div className="flex flex-col gap-2 border-b border-[#eaf1ed] p-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
                        <div>
                            <h2 className="text-lg font-bold text-[#0f233a]">Assigned and active work</h2>
                            <p className="mt-1 text-xs text-[#5d7080]">
                                Review current assignments, declined technicians, and other requests that may need reassignment.
                            </p>
                        </div>
                        <span className="text-xs font-semibold text-[#5d7080]">
                            {assignedRequests.length} request{assignedRequests.length === 1 ? '' : 's'}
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
                                className="rounded-lg border border-[#d6e0e6] px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                            >
                                Retry assigned requests
                            </button>
                        </div>
                    )}

                    {assignedLoading && assignedRequests.length === 0 ? (
                        <div className="p-4 sm:p-5"><LoadingState label="Loading assigned requests..." /></div>
                    ) : assignedRequests.length === 0 && !assignedError ? (
                        <div className="p-4 sm:p-5">
                            <EmptyState
                                icon={<ClipboardList className="h-6 w-6" />}
                                title={search.trim() ? 'No matching assigned work' : 'No assigned or active work'}
                                description={search.trim()
                                    ? 'Try another reference, title, or location.'
                                    : 'Requests will appear here after assignment or when work becomes active.'}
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
                                    <article key={request.id} className={`flex min-w-0 flex-col rounded-xl border p-4 ${isDeclined ? 'border-amber-200 bg-amber-50/40' : 'border-[#e5eeea] bg-white'}`}>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <StatusBadge value={request.status} label={formatEnumLabel(request.status)} />
                                            <StatusBadge value={request.priority} label={formatEnumLabel(request.priority)} />
                                            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${assignmentStateClass}`}>
                                                {assignmentStateLabel}
                                            </span>
                                        </div>
                                        <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">{request.referenceNumber}</p>
                                        <h3 className="mt-1 line-clamp-2 text-base font-bold text-[#0f233a]">{request.title}</h3>
                                        <dl className="mt-4 grid gap-3 border-t border-[#eaf1ed] pt-3 text-sm">
                                            <div>
                                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Service team</dt>
                                                <dd className="mt-1 font-medium text-[#0f233a]">{summary?.serviceTeam?.name || 'No service team recorded'}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                                                    {isDeclined || request.assignmentState === 'OTHER' ? 'Previous technician' : 'Assigned technician'}
                                                </dt>
                                                <dd className="mt-1 font-medium text-[#0f233a]">{summary?.assignedToUser?.fullName || 'No technician recorded'}</dd>
                                            </div>
                                            {isDeclined && (
                                                <>
                                                    <div>
                                                        <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Decline reason</dt>
                                                        <dd className="mt-1 whitespace-pre-wrap text-sm leading-5 text-[#3e5263]">{summary?.reason || 'No decline reason recorded.'}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Date declined</dt>
                                                        <dd className="mt-1 font-medium text-[#0f233a]">
                                                            {summary?.unassignedAt ? formatDateTime(summary.unassignedAt) : 'Date unavailable'}
                                                        </dd>
                                                    </div>
                                                </>
                                            )}
                                            {isActive && summary?.assignedAt && (
                                                <div>
                                                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Assigned on</dt>
                                                    <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(summary.assignedAt)}</dd>
                                                </div>
                                            )}
                                        </dl>
                                        <div className="mt-auto flex flex-col gap-2 pt-4 sm:flex-row">
                                            <button
                                                type="button"
                                                onClick={() => openRequestDetails(request)}
                                                className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-[#d6e0e6] px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-[#f8fbf9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b533b]"
                                            >
                                                <Eye className="h-4 w-4" aria-hidden="true" />
                                                Review request
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openReassignment(request, summary, request)}
                                                className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-[#0b533b] px-3 py-2 text-sm font-bold text-white hover:bg-[#08422f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b533b]"
                                            >
                                                {isDeclined || request.assignmentState === 'OTHER'
                                                    ? 'Reassign request'
                                                    : isActive
                                                        ? 'Reassign technician'
                                                        : 'Assign technician'}
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : null}
                    {assignedLoading && assignedRequests.length > 0 && (
                        <p role="status" className="border-t border-[#eaf1ed] px-5 py-3 text-xs text-[#5d7080]">
                            Refreshing assigned requests...
                        </p>
                    )}
                </section>

            <ReportsOverview
                title="Coordination reports"
                description="Operational workload, assignment and service performance for coordination."
            />

            <Modal
                open={Boolean(selectedRequest)}
                title={requestDetail ? `${requestDetail.referenceNumber} - ${requestDetail.title}` : 'Service request details'}
                subtitle={requestDetail ? `Submitted by ${requestDetail.requester?.fullName || 'Campus user'}` : undefined}
                onClose={closeDetails}
                maxWidth="max-w-3xl"
            >
                {detailLoading && <LoadingState label="Loading request details..." />}
                {detailError && (
                    <div className="space-y-3">
                        <ErrorAlert message={detailError} />
                        <button
                            type="button"
                            onClick={retryRequestDetails}
                            className="rounded-lg border border-[#d6e0e6] px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                        >
                            Try again
                        </button>
                    </div>
                )}
                {requestDetail && (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge value={requestDetail.status} label={formatEnumLabel(requestDetail.status)} />
                            <StatusBadge value={requestDetail.priority} label={formatEnumLabel(requestDetail.priority)} />
                            <span className="rounded-full border border-[#dce8e1] bg-[#f8fbf9] px-2.5 py-0.5 text-xs font-semibold text-[#0f233a]">
                                {requestDetail.category?.name || 'Uncategorized request'}
                            </span>
                        </div>
                        <section className="rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Description</h3>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#0f233a]">
                                {requestDetail.description}
                            </p>
                        </section>
                        <dl className="grid gap-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Location</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">
                                    {requestDetail.campusLocation?.name || requestDetail.locationText}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Submitted</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(requestDetail.submittedAt)}</dd>
                            </div>
                            {requestDetail.campusLocation?.building && (
                                <div>
                                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Building</dt>
                                    <dd className="mt-1 font-medium text-[#0f233a]">{requestDetail.campusLocation.building}</dd>
                                </div>
                            )}
                        </dl>
                        <AssignmentHistory key={requestDetail.id} requestId={requestDetail.id} />
                        <ResolutionReviewPanel
                            key={`resolution-${requestDetail.id}`}
                            requestId={requestDetail.id}
                            requestStatus={requestDetail.status}
                            onChanged={() => setDetailRetry((value) => value + 1)}
                        />
                        <div className="flex flex-col-reverse gap-2 border-t border-[#eaf1ed] pt-4 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={closeDetails}
                                className="rounded-xl border border-[#d6e0e6] px-4 py-2.5 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                            >
                                Close
                            </button>
                            {REASSIGNABLE_STATUSES.includes(selectedRequest?.status) ? (
                                <button
                                    type="button"
                                    onClick={() => openReassignment(
                                        requestDetail,
                                        selectedRequest.assignmentSummary,
                                        selectedRequest,
                                    )}
                                    className="rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f]"
                                >
                                    Reassign request
                                </button>
                            ) : INITIAL_ASSIGNABLE_STATUSES.includes(requestDetail.status) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAssignmentContext({
                                            request: requestDetail,
                                            mode: 'initial',
                                            previousAssignment: null,
                                            queueRequest: null,
                                        });
                                        closeDetails();
                                    }}
                                    className="rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f]"
                                >
                                    Assign request
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

            <Modal
                open={Boolean(assignmentContext)}
                title={assignmentContext?.mode === 'reassign' ? 'Reassign service request' : 'Assign service request'}
                subtitle={assignmentContext?.mode === 'reassign'
                    ? 'Select an active team and eligible technician, then review the change.'
                    : 'Select an active team and an eligible technician.'}
                onClose={closeAssignment}
                maxWidth="max-w-xl"
            >
                {assignmentContext && (
                    <AssignmentForm
                        request={assignmentContext.request}
                        onAssigned={handleAssignmentComplete}
                        onCancel={closeAssignment}
                        mode={assignmentContext.mode}
                        previousAssignment={assignmentContext.previousAssignment}
                    />
                )}
            </Modal>
            </main>
        </RoleWorkspaceLayout>
    );
}
