import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    CalendarDays,
    Ban,
    CheckCircle2,
    ClipboardList,
    Clock3,
    Bell,
    Eye,
    FilePlus2,
    MapPin,
    RefreshCw,
    Search,
} from 'lucide-react';
import { assignmentApi } from '@/services/assignmentApi';
import { notificationApi } from '@/services/notificationApi';
import { normalizeNotificationList } from '@/utils/notificationHelpers';
import NotificationBell from '@/components/notifications/NotificationBell';
import ActiveNotices from '@/components/notices/ActiveNotices';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import WelcomeBanner from '@/components/dashboard/WelcomeBanner';
import QuickActions from '@/components/dashboard/QuickActions';
import { getApiErrorMessage } from '@/services/api';
import { canCancelRequest } from '@/utils/requestActions';
import { buildClarificationResponsePayload, canRespondToClarification } from '@/utils/clarificationActions';
import {
    EmptyState,
    ErrorAlert,
    LoadingState,
    Modal,
    PaginationControls,
    StatCard,
    StatusBadge,
    SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';

const REQUEST_STATUSES = [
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
const REQUEST_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const PAGE_SIZE = 15;
const INITIAL_FORM = {
    title: '',
    description: '',
    categoryId: '',
    campusLocationId: '',
    locationText: '',
    priority: 'MEDIUM',
};
const REVIEW_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION', 'REOPENED'];
const ACTIVE_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'];
const COMPLETED_STATUSES = ['RESOLVED', 'CLOSED'];

function getLocationLabel(request) {
    const campusLocation = request.campusLocation;
    if (campusLocation?.name)
        return campusLocation.name;

    const details = [campusLocation?.building, campusLocation?.block].filter(Boolean).join(', ');
    return details || request.locationText || 'Location unavailable';
}

function validateRequestForm(form) {
    const errors = {};
    const title = form.title.trim();
    const description = form.description.trim();
    const locationText = form.locationText.trim();

    if (title.length < 3)
        errors.title = 'Title must be at least 3 characters.';
    else if (title.length > 200)
        errors.title = 'Title cannot exceed 200 characters.';

    if (description.length < 5)
        errors.description = 'Description must be at least 5 characters.';
    else if (description.length > 4000)
        errors.description = 'Description cannot exceed 4000 characters.';

    if (!form.categoryId)
        errors.categoryId = 'Select a service category.';

    if (locationText.length < 2)
        errors.locationText = 'Enter a building, room, or location detail.';
    else if (locationText.length > 255)
        errors.locationText = 'Location details cannot exceed 255 characters.';

    return errors;
}

function RequestCard({ request, onOpenDetails }) {
    return (
        <article className="rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value={request.status} />
                <StatusBadge value={request.priority} />
            </div>
            <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">
                {request.referenceNumber}
            </p>
            <h3 className="mt-1 text-base font-bold leading-6 text-[#0f233a]">{request.title}</h3>
            <dl className="mt-4 grid gap-3 border-t border-[#eaf1ed] pt-4 text-sm sm:grid-cols-2">
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Category</dt>
                    <dd className="mt-1 font-medium text-[#0f233a]">
                        {request.category?.name || 'Category unavailable'}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Location</dt>
                    <dd className="mt-1 flex items-start gap-1.5 font-medium text-[#0f233a]">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
                        {getLocationLabel(request)}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Submitted</dt>
                    <dd className="mt-1 flex items-start gap-1.5 font-medium text-[#0f233a]">
                        <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
                        {formatDateTime(request.submittedAt)}
                    </dd>
                </div>
            </dl>
            <button
                type="button"
                onClick={() => onOpenDetails(request)}
                className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#d6e0e6] px-3.5 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b533b]"
            >
                <Eye className="h-4 w-4" aria-hidden="true" />
                View request
            </button>
        </article>
    );
}

export function StudentWorkspace({ user, onSignOut }) {
    const [requests, setRequests] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: PAGE_SIZE,
        total: 0,
        totalPages: 1,
    });
    const [categories, setCategories] = useState([]);
    const [locations, setLocations] = useState([]);
    const [catalogLoading, setCatalogLoading] = useState(true);
    const [catalogError, setCatalogError] = useState('');
    const [catalogRetry, setCatalogRetry] = useState(0);
    const [listLoading, setListLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [page, setPage] = useState(1);
    const [success, setSuccess] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState(INITIAL_FORM);
    const [formErrors, setFormErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [selectedRequestId, setSelectedRequestId] = useState(null);
    const [requestDetail, setRequestDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');
    const [detailRetry, setDetailRetry] = useState(0);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelError, setCancelError] = useState('');
    const [cancelling, setCancelling] = useState(false);
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState('');
    const [clarifications, setClarifications] = useState([]);
    const [clarificationsLoading, setClarificationsLoading] = useState(false);
    const [clarificationsError, setClarificationsError] = useState('');
    const [clarificationResponse, setClarificationResponse] = useState('');
    const [clarificationFormError, setClarificationFormError] = useState('');
    const [clarificationSuccess, setClarificationSuccess] = useState('');
    const [respondingClarificationId, setRespondingClarificationId] = useState(null);
    const [studentOverview, setStudentOverview] = useState({
        total: 0,
        pending: 0,
        active: 0,
        completed: 0,
    });
    const [recentRequests, setRecentRequests] = useState([]);
    const [recentNotifications, setRecentNotifications] = useState([]);
    const [overviewLoading, setOverviewLoading] = useState(true);
    const [overviewError, setOverviewError] = useState('');
    const catalogPromiseRef = useRef(null);
    const listPromiseRef = useRef(null);
    const detailPromiseRef = useRef(null);
    const submitLockRef = useRef(false);

    useEffect(() => {
        let current = true;

        const lifecycleStatuses = [
            'SUBMITTED',
            'UNDER_REVIEW',
            'AWAITING_INFORMATION',
            'ASSIGNED',
            'IN_PROGRESS',
            'ESCALATED',
            'REOPENED',
            'RESOLVED',
            'CLOSED',
            'REJECTED',
            'CANCELLED',
        ];

        Promise.all([
            Promise.all(lifecycleStatuses.map((status) =>
                assignmentApi.listRequests({ page: 1, pageSize: 1, status }),
            )),
            assignmentApi.listRequests({ page: 1, pageSize: 5 }),
            notificationApi.list({ page: 1, pageSize: 5 }),
        ])
            .then(([statusResults, recent, notifications]) => {
                if (!current)
                    return;
                const totalsByStatus = Object.fromEntries(
                    lifecycleStatuses.map((status, index) => [
                        status,
                        statusResults[index]?.pagination?.total ?? 0,
                    ]),
                );
                setStudentOverview({
                    total: recent.pagination?.total ?? 0,
                    pending: ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION'].reduce(
                        (sum, status) => sum + (totalsByStatus[status] ?? 0),
                        0,
                    ),
                    active: ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'REOPENED'].reduce(
                        (sum, status) => sum + (totalsByStatus[status] ?? 0),
                        0,
                    ),
                    completed: ['RESOLVED', 'CLOSED'].reduce(
                        (sum, status) => sum + (totalsByStatus[status] ?? 0),
                        0,
                    ),
                });
                setRecentRequests(Array.isArray(recent.items) ? recent.items.slice(0, 5) : []);
                setRecentNotifications(normalizeNotificationList(notifications).items);
                setOverviewError('');
            })
            .catch((error) => {
                if (current)
                    setOverviewError(getApiErrorMessage(error));
            })
            .finally(() => {
                if (current)
                    setOverviewLoading(false);
            });

        return () => {
            current = false;
        };
    }, [refreshKey]);

    useEffect(() => {
        let current = true;
        if (!catalogPromiseRef.current) {
            catalogPromiseRef.current = Promise.all([
                assignmentApi.listCategories(),
                assignmentApi.listLocations(),
            ]);
        }

        catalogPromiseRef.current
            .then(([activeCategories, activeLocations]) => {
                if (!current)
                    return;
                setCategories(activeCategories);
                setLocations(activeLocations);
                setCatalogError('');
            })
            .catch((error) => {
                if (current)
                    setCatalogError(getApiErrorMessage(error));
            })
            .finally(() => {
                if (current)
                    setCatalogLoading(false);
            });

        return () => {
            current = false;
        };
    }, [catalogRetry]);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
        return () => window.clearTimeout(timer);
    }, [search]);

    const queryParams = useMemo(() => {
        const params = { page, pageSize: PAGE_SIZE };
        if (debouncedSearch)
            params.q = debouncedSearch;
        if (statusFilter)
            params.status = statusFilter;
        if (categoryFilter)
            params.categoryId = categoryFilter;
        if (priorityFilter)
            params.priority = priorityFilter;
        return params;
    }, [categoryFilter, debouncedSearch, page, priorityFilter, statusFilter]);
    const queryKey = JSON.stringify(queryParams);

    useEffect(() => {
        let current = true;
        const key = `${queryKey}:${refreshKey}`;

        if (!listPromiseRef.current || listPromiseRef.current.key !== key) {
            listPromiseRef.current = {
                key,
                promise: assignmentApi.listRequests(queryParams),
            };
        }

        listPromiseRef.current.promise
            .then((result) => {
                if (!Array.isArray(result.items) || !result.pagination) {
                    throw new Error('The server returned an invalid request list.');
                }
                if (!current)
                    return;
                setRequests(result.items);
                setPagination(result.pagination);
                setListError('');
            })
            .catch((error) => {
                if (current)
                    setListError(getApiErrorMessage(error));
            })
            .finally(() => {
                if (current)
                    setListLoading(false);
            });

        return () => {
            current = false;
        };
    }, [queryKey, queryParams, refreshKey]);

    useEffect(() => {
        if (!selectedRequestId)
            return undefined;

        let current = true;
        const key = `${selectedRequestId}:${detailRetry}`;

        if (!detailPromiseRef.current || detailPromiseRef.current.key !== key) {
            detailPromiseRef.current = {
                key,
                promise: assignmentApi.getRequestDetail(selectedRequestId),
            };
        }

        detailPromiseRef.current.promise
            .then((detail) => {
                if (current)
                    setRequestDetail(detail);
            })
            .catch((error) => {
                if (current)
                    setDetailError(getApiErrorMessage(error));
            })
            .finally(() => {
                if (current)
                    setDetailLoading(false);
            });

        return () => {
            current = false;
        };
    }, [detailRetry, selectedRequestId]);

    const refreshRequests = useCallback(() => {
        setListLoading(true);
        setListError('');
        setRefreshKey((value) => value + 1);
    }, []);

    const retryCatalogs = () => {
        catalogPromiseRef.current = null;
        setCatalogLoading(true);
        setCatalogError('');
        setCatalogRetry((value) => value + 1);
    };

    const updateFormField = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
        setFormErrors((current) => {
            if (!current[field])
                return current;
            const next = { ...current };
            delete next[field];
            return next;
        });
        setFormError('');
    };

    const openForm = () => {
        setForm(INITIAL_FORM);
        setFormErrors({});
        setFormError('');
        setFormOpen(true);
    };

    const closeForm = () => {
        if (!submitLockRef.current)
            setFormOpen(false);
    };

    const openDetails = (request) => {
        setSelectedRequestId(request.id);
        setRequestDetail(null);
        setDetailLoading(true);
        setDetailError('');
        setDetailRetry(0);
        setCancelOpen(false);
        setCancelReason('');
        setCancelError('');
        setHistory([]);
        setClarifications([]);
        setClarificationResponse('');
        setClarificationFormError('');
        setClarificationSuccess('');
        loadHistory(request.id);
        loadClarifications(request.id);
    };

    const loadClarifications = (requestId) => {
        setClarificationsLoading(true);
        setClarificationsError('');
        assignmentApi.listClarifications(requestId)
            .then((items) => setClarifications(items))
            .catch((error) => setClarificationsError(getApiErrorMessage(error)))
            .finally(() => setClarificationsLoading(false));
    };

    const handleClarificationResponse = async (clarificationId) => {
        setClarificationFormError('');
        setClarificationSuccess('');
        let payload;
        try {
            payload = buildClarificationResponsePayload(clarificationResponse);
        }
        catch (error) {
            setClarificationFormError(error.message);
            return;
        }
        setRespondingClarificationId(clarificationId);
        try {
            const result = await assignmentApi.respondToClarification(clarificationId, payload.response);
            setClarifications((current) => current.map((entry) => entry.id === clarificationId
                ? { ...entry, status: result.status, response: result.response, respondedAt: new Date().toISOString(), respondedBy: user ? { id: user.id, fullName: user.fullName } : entry.respondedBy }
                : entry));
            setClarificationResponse('');
            setClarificationSuccess('Your response was submitted.');
            setDetailRetry((value) => value + 1);
            setRefreshKey((value) => value + 1);
        }
        catch (error) {
            setClarificationFormError(getApiErrorMessage(error));
        }
        finally {
            setRespondingClarificationId(null);
        }
    };

    const loadHistory = (requestId) => {
        setHistoryLoading(true);
        setHistoryError('');
        assignmentApi.getRequestHistory(requestId)
            .then((timeline) => setHistory(timeline))
            .catch((error) => setHistoryError(getApiErrorMessage(error)))
            .finally(() => setHistoryLoading(false));
    };

    const closeDetails = () => {
        setSelectedRequestId(null);
        setRequestDetail(null);
        setDetailError('');
        setCancelOpen(false);
        setCancelReason('');
        setCancelError('');
        setHistory([]);
        setHistoryError('');
        setClarifications([]);
        setClarificationsError('');
        setClarificationResponse('');
        setClarificationFormError('');
        setClarificationSuccess('');
    };

    const handleCancelRequest = async () => {
        if (!selectedRequestId)
            return;
        setCancelError('');
        setCancelling(true);
        try {
            const updated = await assignmentApi.cancelRequest(selectedRequestId, cancelReason.trim());
            setRequestDetail(updated);
            setRequests((current) => current.map((item) => item.id === updated.id ? { ...item, status: updated.status } : item));
            setSuccess(`Request ${updated.referenceNumber} was cancelled.`);
            setCancelOpen(false);
            setCancelReason('');
            setRefreshKey((value) => value + 1);
            loadHistory(selectedRequestId);
        }
        catch (error) {
            setCancelError(getApiErrorMessage(error));
        }
        finally {
            setCancelling(false);
        }
    };

    const retryDetails = () => {
        detailPromiseRef.current = null;
        setRequestDetail(null);
        setDetailError('');
        setDetailLoading(true);
        setDetailRetry((value) => value + 1);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submitLockRef.current)
            return;

        const errors = validateRequestForm(form);
        setFormErrors(errors);
        setFormError('');
        if (Object.keys(errors).length > 0)
            return;

        submitLockRef.current = true;
        setSubmitting(true);
        try {
            const created = await assignmentApi.createRequest({
                title: form.title.trim(),
                description: form.description.trim(),
                categoryId: form.categoryId,
                campusLocationId: form.campusLocationId || null,
                locationText: form.locationText.trim(),
                priority: form.priority,
            });
            setSuccess(
                created.referenceNumber
                    ? `Your service request was submitted. Reference: ${created.referenceNumber}.`
                    : 'Your service request was submitted successfully.',
            );
            setFormOpen(false);
            setForm(INITIAL_FORM);
            setSearch('');
            setDebouncedSearch('');
            setStatusFilter('');
            setCategoryFilter('');
            setPriorityFilter('');
            setPage(1);
            setListLoading(true);
            setListError('');
            setRefreshKey((value) => value + 1);
        }
        catch (error) {
            setFormError(getApiErrorMessage(error));
        }
        finally {
            submitLockRef.current = false;
            setSubmitting(false);
        }
    };

    const changeFilter = (setter) => (event) => {
        setter(event.target.value);
        setPage(1);
        setListLoading(true);
        setListError('');
    };

    const changePage = (nextPage) => {
        setPage(nextPage);
        setListLoading(true);
        setListError('');
    };

    const pageRequests = requests;
    const reviewCount = pageRequests.filter((request) => REVIEW_STATUSES.includes(request.status)).length;
    const activeCount = pageRequests.filter((request) => ACTIVE_STATUSES.includes(request.status)).length;
    const completedCount = pageRequests.filter((request) => COMPLETED_STATUSES.includes(request.status)).length;
    const selectedRequest = requests.find(({ id }) => id === selectedRequestId);

    return (
        <RoleWorkspaceLayout
            eyebrow="Requester workspace"
            title="My campus services"
            subtitle="Student, instructor and administrative staff"
            navItems={[
                { href: '#overview', label: 'Dashboard' },
                { label: 'Submit Request', onClick: openForm },
                { href: '#student-requests-title', label: 'My Requests' },
                { href: '/notifications', label: 'Notifications' },
                { href: '/profile', label: 'Profile' },
                { href: '/profile#account-settings', label: 'Settings' },
            ]}
            searchValue={search}
            onSearchChange={(value) => {
                setSearch(value);
                setPage(1);
                setListLoading(true);
                setListError('');
            }}
            searchPlaceholder="Search my requests"
        >
            <main id="overview" className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
                <WelcomeBanner
                    eyebrow="Student services"
                    title={`Welcome, ${user.fullName}`}
                    description="Submit campus service requests and follow their status, clarifications, and resolutions from one workspace."
                    actions={
                        <>
                            <button type="button" onClick={openForm} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gold-400 px-4 py-2.5 text-sm font-bold text-[#0f233a] hover:bg-gold-300">
                                <FilePlus2 className="h-4 w-4" />
                                New request
                            </button>
                            <button type="button" onClick={refreshRequests} disabled={listLoading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15">
                                <RefreshCw className={`h-4 w-4 ${listLoading ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>
                        </>
                    }
                />
                <div id="quick-actions" className="scroll-mt-24">
                    <QuickActions actions={[
                        { label: 'Create service request', description: 'Submit a new campus issue', icon: FilePlus2, onClick: openForm },
                        { label: 'View my requests', description: 'Search and filter submitted requests', icon: ClipboardList, to: '#student-requests-title' },
                        { label: 'Notifications', description: 'Review status and assignment updates', icon: CalendarDays, to: '/notifications' },
                        { label: 'Profile and security', description: 'Review account details and password', icon: MapPin, to: '/profile' },
                    ]} />
                </div>
                <section className="hidden flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0b533b]">Student services</p>
                        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f233a] sm:text-3xl">
                            Welcome, {user.fullName}
                        </h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#586b7c]">
                            Submit campus service requests and follow their status from your student account.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={refreshRequests}
                            disabled={listLoading}
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#d6e0e6] bg-white px-4 py-2.5 text-sm font-semibold text-[#0f233a] shadow-sm hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                        >
                            <RefreshCw className={`h-4 w-4 ${listLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                            {listLoading ? 'Refreshing...' : 'Refresh'}
                        </button>
                        <button
                            type="button"
                            onClick={openForm}
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b533b]"
                        >
                            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                            Submit Service Request
                        </button>
                    </div>
                </section>

                <ActiveNotices />
{success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}
                {listError && <ErrorAlert message={listError} />}
{overviewError && <ErrorAlert message={overviewError} />}

                <section aria-label="My request summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <button type="button" onClick={() => { setStatusFilter(''); setPage(1); document.getElementById('student-requests-title')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-left">
                        <StatCard label="Total Requests" value={overviewLoading ? '—' : studentOverview.total} subtext="All your submitted requests" icon={<ClipboardList className="h-5 w-5" />} accent="navy" />
                    </button>
                    <button type="button" onClick={() => { setStatusFilter('SUBMITTED'); setPage(1); document.getElementById('student-requests-title')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-left">
                        <StatCard label="Pending Requests" value={overviewLoading ? '—' : studentOverview.pending} subtext="Submitted or awaiting review" icon={<Clock3 className="h-5 w-5" />} accent="amber" />
                    </button>
                    <button type="button" onClick={() => { setStatusFilter('IN_PROGRESS'); setPage(1); document.getElementById('student-requests-title')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-left">
                        <StatCard label="In Progress" value={overviewLoading ? '—' : studentOverview.active} subtext="Assigned or actively worked" icon={<MapPin className="h-5 w-5" />} accent="green" />
                    </button>
                    <button type="button" onClick={() => { setStatusFilter('RESOLVED'); setPage(1); document.getElementById('student-requests-title')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-left">
                        <StatCard label="Completed Requests" value={overviewLoading ? '—' : studentOverview.completed} subtext="Resolved or closed" icon={<CheckCircle2 className="h-5 w-5" />} accent="green" />
                    </button>
                </section>

                <div className="grid gap-5 xl:grid-cols-[1.55fr_0.75fr]">
                    <section className="min-w-0 rounded-2xl border border-ui-border bg-white shadow-card">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <h2 className="text-sm font-bold text-[#10233F]">Recent Requests</h2>
                                <p className="mt-0.5 text-xs text-[#64748B]">Latest service requests from your account</p>
                            </div>
                            <Link to="#student-requests-title" className="text-xs font-bold text-[#064E3B] hover:underline">View All</Link>
                        </div>
                        {overviewLoading ? (
                            <LoadingState label="Loading recent requests..." />
                        ) : recentRequests.length === 0 ? (
                            <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No recent requests" description="Submit a campus service request to begin tracking it here." />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[620px] text-left text-xs">
                                    <thead className="bg-[#F8FAF9] text-[11px] uppercase tracking-wide text-[#64748B]">
                                        <tr>
                                            <th className="px-5 py-3">Reference</th>
                                            <th className="px-5 py-3">Request</th>
                                            <th className="px-5 py-3">Category</th>
                                            <th className="px-5 py-3">Priority</th>
                                            <th className="px-5 py-3">Status</th>
                                            <th className="px-5 py-3">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {recentRequests.map((request) => (
                                            <tr key={request.id} className="text-[#10233F]">
                                                <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#064E3B]">{request.referenceNumber}</td>
                                                <td className="max-w-[180px] px-5 py-3">
                                                    <p className="truncate font-semibold">{request.title}</p>
                                                    <p className="mt-0.5 text-[11px] text-[#64748B]">{formatDateTime(request.submittedAt)}</p>
                                                </td>
                                                <td className="px-5 py-3 text-[#64748B]">{request.category?.name || 'Uncategorised'}</td>
                                                <td className="px-5 py-3"><StatusBadge value={request.priority} /></td>
                                                <td className="px-5 py-3"><StatusBadge value={request.status} /></td>
                                                <td className="px-5 py-3">
                                                    <button type="button" onClick={() => openDetails(request)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#DCE5E0] px-2.5 py-1.5 font-semibold text-[#064E3B] hover:bg-[#EAF5EF]">
                                                        <Eye className="h-3.5 w-3.5" />View
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="min-w-0 rounded-2xl border border-ui-border bg-white p-5 shadow-card">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="flex items-center gap-2 text-sm font-bold text-[#10233F]"><Bell className="h-4 w-4 text-[#064E3B]" />Notifications</h2>
                                <p className="mt-0.5 text-xs text-[#64748B]">Recent account updates</p>
                            </div>
                            <Link to="/notifications" className="text-xs font-bold text-[#064E3B] hover:underline">View All</Link>
                        </div>
                        {overviewLoading ? (
                            <LoadingState label="Loading notifications..." />
                        ) : recentNotifications.length === 0 ? (
                            <p className="mt-5 rounded-xl bg-[#F8FAF9] px-4 py-5 text-sm text-[#64748B]">No notifications yet.</p>
                        ) : (
                            <ul className="mt-4 divide-y divide-slate-100">
                                {recentNotifications.slice(0, 5).map((notification) => (
                                    <li key={notification.id} className="py-3">
                                        <p className="text-xs font-bold text-[#10233F]">{notification.title}</p>
                                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#64748B]">{notification.message}</p>
                                        <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(notification.createdAt)}</p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>

                <section aria-labelledby="student-requests-title" className="space-y-4">
                    <div>
                        <h2 id="student-requests-title" className="text-xl font-extrabold tracking-tight text-[#10233F]">My Requests</h2>
                        <p className="mt-1 text-sm text-[#5d7080]">
                            View and track the progress of your campus service requests.
                        </p>
                    </div>

                    <div className="grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_2px_8px_rgba(15,35,50,0.05)] sm:grid-cols-2 xl:grid-cols-3">
                        <label className="relative block sm:col-span-2 xl:col-span-3">
                            <span className="sr-only">Search my requests</span>
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]" aria-hidden="true" />
                            <input
                                type="search"
                                value={search}
                                maxLength={120}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                    setListLoading(true);
                                    setListError('');
                                }}
                                placeholder="Search reference, title, or location"
                                className="h-10 w-full rounded-xl border border-[#d6e0e6] pl-10 pr-3 text-sm outline-none focus:border-[#0b533b]"
                            />
                        </label>
                        <label>
                            <span className="sr-only">Filter by status</span>
                            <select
                                value={statusFilter}
                                onChange={changeFilter(setStatusFilter)}
                                className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]"
                            >
                                <option value="">All statuses</option>
                                {REQUEST_STATUSES.map((status) => (
                                    <option key={status} value={status}>{formatEnumLabel(status)}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            <span className="sr-only">Filter by category</span>
                            <select
                                value={categoryFilter}
                                onChange={changeFilter(setCategoryFilter)}
                                className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]"
                            >
                                <option value="">All categories</option>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{category.name}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            <span className="sr-only">Filter by priority</span>
                            <select
                                value={priorityFilter}
                                onChange={changeFilter(setPriorityFilter)}
                                className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]"
                            >
                                <option value="">All priorities</option>
                                {REQUEST_PRIORITIES.map((priority) => (
                                    <option key={priority} value={priority}>{formatEnumLabel(priority)}</option>
                                ))}
                            </select>
                        </label>
                    </div>

                    {listLoading && requests.length === 0 ? (
                        <LoadingState label="Loading your service requests..." />
                    ) : listError && requests.length === 0 ? (
                        <div className="space-y-3">
                            <button
                                type="button"
                                onClick={refreshRequests}
                                className="rounded-xl border border-[#d6e0e6] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                            >
                                Retry loading requests
                            </button>
                        </div>
                    ) : requests.length === 0 ? (
                        <EmptyState
                            icon={<ClipboardList className="h-6 w-6" />}
                            title="No service requests found"
                            description={search || statusFilter || categoryFilter || priorityFilter
                                ? 'Try changing your search or filters, or submit a new service request.'
                                : 'Your submitted campus service requests will appear here.'}
                            action={(
                                <button
                                    type="button"
                                    onClick={openForm}
                                    className="inline-flex items-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f]"
                                >
                                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                                    Submit Service Request
                                </button>
                            )}
                        />
                    ) : (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                                {requests.map((request) => (
                                    <RequestCard
                                        key={request.id}
                                        request={request}
                                        onOpenDetails={openDetails}
                                    />
                                ))}
                            </div>
                            <PaginationControls
                                pagination={pagination}
                                onPageChange={changePage}
                            />
                        </>
                    )}
                </section>

            <Modal
                open={formOpen}
                title="Submit a service request"
                subtitle="Describe the campus service issue so it can be routed to the right team."
                onClose={closeForm}
                maxWidth="max-w-2xl"
            >
                <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)} noValidate>
                    {formError && <ErrorAlert message={formError} />}
                    {catalogError && (
                        <div className="space-y-2">
                            <ErrorAlert message={catalogError} />
                            <button
                                type="button"
                                onClick={retryCatalogs}
                                className="rounded-lg border border-[#d6e0e6] px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                            >
                                Retry loading categories and locations
                            </button>
                        </div>
                    )}
                    <div>
                        <label htmlFor="student-request-title" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                            Request title <span className="text-red-700">*</span>
                        </label>
                        <input
                            id="student-request-title"
                            value={form.title}
                            maxLength={200}
                            onChange={(event) => updateFormField('title', event.target.value)}
                            aria-invalid={Boolean(formErrors.title)}
                            aria-describedby={formErrors.title ? 'student-request-title-error' : undefined}
                            className="h-11 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"
                        />
                        {formErrors.title && <p id="student-request-title-error" className="mt-1 text-xs text-red-700">{formErrors.title}</p>}
                    </div>
                    <div>
                        <label htmlFor="student-request-description" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                            Description <span className="text-red-700">*</span>
                        </label>
                        <textarea
                            id="student-request-description"
                            rows={4}
                            maxLength={4000}
                            value={form.description}
                            onChange={(event) => updateFormField('description', event.target.value)}
                            aria-invalid={Boolean(formErrors.description)}
                            aria-describedby={formErrors.description ? 'student-request-description-error' : undefined}
                            className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"
                        />
                        {formErrors.description && <p id="student-request-description-error" className="mt-1 text-xs text-red-700">{formErrors.description}</p>}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="student-request-category" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                                Service category <span className="text-red-700">*</span>
                            </label>
                            <select
                                id="student-request-category"
                                value={form.categoryId}
                                onChange={(event) => updateFormField('categoryId', event.target.value)}
                                aria-invalid={Boolean(formErrors.categoryId)}
                                aria-describedby={formErrors.categoryId ? 'student-request-category-error' : undefined}
                                disabled={catalogLoading || categories.length === 0}
                                className="h-11 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                            >
                                <option value="">Select a category</option>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{category.name}</option>
                                ))}
                            </select>
                            {formErrors.categoryId && <p id="student-request-category-error" className="mt-1 text-xs text-red-700">{formErrors.categoryId}</p>}
                        </div>
                        <div>
                            <label htmlFor="student-request-location" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                                Campus location
                            </label>
                            <select
                                id="student-request-location"
                                value={form.campusLocationId}
                                onChange={(event) => updateFormField('campusLocationId', event.target.value)}
                                disabled={catalogLoading}
                                className="h-11 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                            >
                                <option value="">Select a location (optional)</option>
                                {locations.map((location) => (
                                    <option key={location.id} value={location.id}>
                                        {[location.name, location.building, location.block].filter(Boolean).join(' · ')}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="student-request-location-text" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                                Building, room, or location details <span className="text-red-700">*</span>
                            </label>
                            <input
                                id="student-request-location-text"
                                value={form.locationText}
                                maxLength={255}
                                onChange={(event) => updateFormField('locationText', event.target.value)}
                                aria-invalid={Boolean(formErrors.locationText)}
                                aria-describedby={formErrors.locationText ? 'student-request-location-error' : undefined}
                                className="h-11 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"
                            />
                            {formErrors.locationText && <p id="student-request-location-error" className="mt-1 text-xs text-red-700">{formErrors.locationText}</p>}
                        </div>
                        <div>
                            <label htmlFor="student-request-priority" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                                Priority
                            </label>
                            <select
                                id="student-request-priority"
                                value={form.priority}
                                onChange={(event) => updateFormField('priority', event.target.value)}
                                className="h-11 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]"
                            >
                                {REQUEST_PRIORITIES.map((priority) => (
                                    <option key={priority} value={priority}>{formatEnumLabel(priority)}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    {categories.length === 0 && !catalogLoading && !catalogError && (
                        <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                            No active service categories are available right now.
                        </p>
                    )}
                    <div className="flex flex-col-reverse gap-2 border-t border-[#eaf1ed] pt-4 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            onClick={closeForm}
                            disabled={submitting}
                            className="rounded-xl border border-[#d6e0e6] px-4 py-2.5 text-sm font-semibold text-[#0f233a] hover:bg-slate-50 disabled:opacity-60"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting || catalogLoading || categories.length === 0}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f] disabled:cursor-wait disabled:opacity-60"
                        >
                            {submitting && <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            {submitting ? 'Submitting...' : 'Submit request'}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(selectedRequestId)}
                title={requestDetail
                    ? `${requestDetail.referenceNumber} · ${requestDetail.title}`
                    : selectedRequest?.referenceNumber || 'Request details'}
                subtitle="Request details and status history"
                onClose={closeDetails}
                maxWidth="max-w-2xl"
            >
                {detailLoading ? (
                    <LoadingState label="Loading request details..." />
                ) : detailError ? (
                    <div className="space-y-3">
                        <ErrorAlert message={detailError} />
                        <button
                            type="button"
                            onClick={retryDetails}
                            className="rounded-xl border border-[#d6e0e6] px-4 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                        >
                            Retry loading details
                        </button>
                    </div>
                ) : requestDetail ? (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge value={requestDetail.status} label={`Status: ${formatEnumLabel(requestDetail.status)}`} />
                            <StatusBadge value={requestDetail.priority} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-[#0f233a]">Description</h3>
                            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#4f6272]">
                                {requestDetail.description}
                            </p>
                        </div>
                        <dl className="grid gap-3 rounded-xl bg-[#f7faf8] p-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Category</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{requestDetail.category?.name || 'Category unavailable'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Campus location</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{getLocationLabel(requestDetail)}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Location details</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{requestDetail.locationText}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Submitted</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(requestDetail.submittedAt)}</dd>
                            </div>
                            {requestDetail.firstResponseAt && (
                                <div>
                                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">First response</dt>
                                    <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(requestDetail.firstResponseAt)}</dd>
                                </div>
                            )}
                            {requestDetail.resolvedAt && (
                                <div>
                                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Resolved</dt>
                                    <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(requestDetail.resolvedAt)}</dd>
                                </div>
                            )}
                            {requestDetail.closedAt && (
                                <div>
                                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Closed</dt>
                                    <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(requestDetail.closedAt)}</dd>
                                </div>
                            )}
                        </dl>
                        <section aria-labelledby="request-status-history-title">
                            <h3 id="request-status-history-title" className="text-sm font-bold text-[#0f233a]">Status history</h3>
                            {requestDetail.statusHistory?.length ? (
                                <ol className="mt-3 space-y-3 border-l-2 border-[#dce9e1] pl-4">
                                    {requestDetail.statusHistory.map((entry) => (
                                        <li key={entry.id} className="relative">
                                            <span className="absolute -left-[1.36rem] top-1.5 h-2.5 w-2.5 rounded-full bg-[#0b533b]" />
                                            <p className="text-sm font-semibold text-[#0f233a]">
                                                {entry.fromStatus
                                                    ? `${formatEnumLabel(entry.fromStatus)} → ${formatEnumLabel(entry.toStatus)}`
                                                    : `Request ${formatEnumLabel(entry.toStatus)}`}
                                            </p>
                                            <p className="mt-0.5 text-xs text-[#5d7080]">
                                                {formatDateTime(entry.changedAt)}
                                                {entry.changedByUser?.fullName ? ` · ${entry.changedByUser.fullName}` : ''}
                                            </p>
                                            {entry.reason && (
                                                <p className="mt-1 text-sm leading-5 text-[#4f6272]">{entry.reason}</p>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            ) : (
                                <p className="mt-2 text-sm text-[#5d7080]">No status history is available.</p>
                            )}
                        </section>

                        <section aria-labelledby="request-clarifications-title">
                            <h3 id="request-clarifications-title" className="text-sm font-bold text-[#0f233a]">Clarifications</h3>
                            {clarificationsLoading ? (
                                <LoadingState label="Loading clarifications..." />
                            ) : clarificationsError ? (
                                <ErrorAlert message={clarificationsError} />
                            ) : clarifications.length === 0 ? (
                                <p className="mt-2 text-sm text-[#5d7080]">No clarification requests.</p>
                            ) : (
                                <ul className="mt-3 space-y-2">
                                    {clarifications.map((entry) => (
                                        <li key={entry.id} className="rounded-xl border border-[#e5eeea] p-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <StatusBadge value={entry.status} />
                                                <span className="text-xs text-[#5d7080]">{formatDateTime(entry.createdAt)}</span>
                                                {entry.requestedBy?.fullName && <span className="text-xs text-[#5d7080]">- asked by {entry.requestedBy.fullName}</span>}
                                            </div>
                                            <p className="mt-1.5 text-sm font-semibold text-[#0f233a]">{entry.question}</p>
                                            {entry.response ? (
                                                <div className="mt-2 rounded-lg bg-[#f4f8f6] p-2">
                                                    <p className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Your response</p>
                                                    <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-[#234d3d]">{entry.response}</p>
                                                    {entry.respondedAt && <p className="mt-1 text-xs text-[#5d7080]">{formatDateTime(entry.respondedAt)}{entry.respondedBy?.fullName ? ` - ${entry.respondedBy.fullName}` : ''}</p>}
                                                </div>
                                            ) : canRespondToClarification(entry, requestDetail.status) ? (
                                                <div className="mt-2 space-y-2">
                                                    {clarificationFormError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{clarificationFormError}</p>}
                                                    <label htmlFor={`clarification-response-${entry.id}`} className="block text-xs font-semibold text-[#0f233a]">Your response *</label>
                                                    <textarea id={`clarification-response-${entry.id}`} rows={3} maxLength={4000} value={clarificationResponse} onChange={(event) => { setClarificationResponse(event.target.value); setClarificationFormError(''); }} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" placeholder="Provide the information the service team needs." />
                                                    <div className="flex justify-end">
                                                        <button type="button" onClick={() => void handleClarificationResponse(entry.id)} disabled={Boolean(respondingClarificationId)} className="rounded-xl bg-[#0b533b] px-4 py-2 text-xs font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
                                                            {respondingClarificationId === entry.id ? 'Submitting...' : 'Submit response'}
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="mt-1 text-xs text-[#5d7080]">A response can no longer be submitted for this clarification.</p>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {clarificationSuccess && <p role="status" className="mt-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">{clarificationSuccess}</p>}
                        </section>

                        <section aria-labelledby="request-cancel-title" className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                            <h3 id="request-cancel-title" className="text-sm font-bold text-[#0f233a]">Cancel request</h3>
                            {canCancelRequest(requestDetail.status) ? (
                                cancelOpen ? (
                                    <div className="mt-2 space-y-2">
                                        <label htmlFor="cancel-reason" className="block text-xs font-semibold text-[#0f233a]">Reason for cancellation *</label>
                                        <textarea id="cancel-reason" rows={3} maxLength={2000} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Explain why this request should be cancelled (at least 5 characters)." className="w-full rounded-xl border border-[#d6e0e6] bg-white p-3 text-sm outline-none focus:border-[#0b533b]" />
                                        {cancelError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{cancelError}</p>}
                                        <div className="flex flex-wrap justify-end gap-2">
                                            <button type="button" onClick={() => { setCancelOpen(false); setCancelError(''); }} disabled={cancelling} className="rounded-xl border border-[#d6e0e6] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f233a] disabled:opacity-60">Keep request</button>
                                            <button type="button" onClick={() => void handleCancelRequest()} disabled={cancelling || cancelReason.trim().length < 5} className="rounded-xl bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-60">
                                                {cancelling ? 'Cancelling...' : 'Confirm cancellation'}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm text-[#4f6272]">You may cancel this request before service work is assigned.</p>
                                        <button type="button" onClick={() => setCancelOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100">
                                            <Ban className="h-3.5 w-3.5" /> Cancel request
                                        </button>
                                    </div>
                                )
                            ) : (
                                <p className="mt-2 text-sm text-[#4f6272]">
                                    {requestDetail.status === 'CANCELLED' ? 'This request has been cancelled.' : 'This request can no longer be cancelled at its current status.'}
                                </p>
                            )}
                        </section>

                        <section aria-labelledby="request-activity-title">
                            <h3 id="request-activity-title" className="text-sm font-bold text-[#0f233a]">Work &amp; assignment history</h3>
                            {historyLoading ? (
                                <LoadingState label="Loading activity history..." />
                            ) : historyError ? (
                                <ErrorAlert message={historyError} />
                            ) : history.filter((entry) => entry.type !== 'STATUS_CHANGED' && !(entry.type === 'WORK_UPDATE' && entry.internal)).length === 0 ? (
                                <p className="mt-2 text-sm text-[#5d7080]">No work or assignment activity yet.</p>
                            ) : (
                                <ol className="mt-3 space-y-2">
                                    {history
                                        .filter((entry) => entry.type !== 'STATUS_CHANGED' && !(entry.type === 'WORK_UPDATE' && entry.internal))
                                        .map((entry) => (
                                            <li key={entry.id} className="rounded-xl border border-[#e5eeea] p-3">
                                                <p className="text-xs font-bold uppercase tracking-wide text-[#0b533b]">{entry.type.replace(/_/g, ' ')}</p>
                                                {entry.type === 'ASSIGNMENT' && (
                                                    <p className="mt-1 text-sm font-semibold text-[#0f233a]">
                                                        Assignment {entry.status}{entry.technician?.fullName ? ` - ${entry.technician.fullName}` : ''}{entry.team?.name ? ` (${entry.team.name})` : ''}
                                                    </p>
                                                )}
                                                {entry.type === 'CLARIFICATION' && (
                                                    <p className="mt-1 text-sm font-semibold text-[#0f233a]">Clarification {entry.status}</p>
                                                )}
                                                {entry.type === 'RESOLUTION' && (
                                                    <p className="mt-1 text-sm font-semibold text-[#0f233a]">Resolution {entry.status}</p>
                                                )}
                                                {entry.type === 'WORK_UPDATE' && (
                                                    <p className="mt-1 text-sm font-semibold text-[#0f233a]">Work update{entry.progressStatus ? ` - ${formatEnumLabel(entry.progressStatus)}` : ''}</p>
                                                )}
                                                {entry.type === 'CLARIFICATION' && <p className="mt-1 text-sm leading-5 text-[#4f6272]">{entry.question}</p>}
                                                {entry.type === 'CLARIFICATION' && entry.response && <p className="mt-1 rounded-lg bg-[#f4f8f6] p-2 text-sm leading-5 text-[#234d3d]">Response: {entry.response}</p>}
                                                {entry.type === 'RESOLUTION' && <p className="mt-1 text-sm leading-5 text-[#4f6272]">{entry.outcome}</p>}
                                                {entry.type === 'WORK_UPDATE' && <p className="mt-1 text-sm leading-5 text-[#4f6272]">{entry.note}</p>}
                                                {entry.type === 'ASSIGNMENT' && entry.reason && <p className="mt-1 text-sm leading-5 text-[#4f6272]">Reason: {entry.reason}</p>}
                                                <p className="mt-1 text-xs text-[#5d7080]">
                                                    {formatDateTime(entry.at)}{entry.actor?.fullName ? ` - ${entry.actor.fullName}` : ''}
                                                </p>
                                            </li>
                                        ))}
                                </ol>
                            )}
                        </section>
                    </div>
                ) : null}
            </Modal>
            </main>
        </RoleWorkspaceLayout>
    );
}
