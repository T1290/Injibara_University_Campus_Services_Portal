import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    Clock3,
    Eye,
    LogOut,
    MapPin,
    RefreshCw,
} from 'lucide-react';
import universityLogo from '@/assets/Injibara_University_Logo_Transparent.png';
import { assignmentApi } from '@/services/assignmentApi';
import NotificationBell from '@/components/notifications/NotificationBell';
import ActiveNotices from '@/components/notices/ActiveNotices';
import { getApiErrorMessage } from '@/services/api';
import { buildClarificationPayload, buildWorkUpdatePayload, canRecordWork, canRequestClarification, WORK_PROGRESS_OPTIONS } from '@/utils/workActions';
import { buildResolutionPayload, canSubmitResolution } from '@/utils/resolutionActions';
import {
    ConfirmDialog,
    EmptyState,
    ErrorAlert,
    LoadingState,
    Modal,
    StatCard,
    StatusBadge,
    SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';

const ACCEPTABLE_REQUEST_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'];
const DECLINE_REASON_MIN_LENGTH = 5;
const DECLINE_REASON_MAX_LENGTH = 2000;

function isAwaitingResponse(assignment) {
    return assignment.status === 'ACTIVE' &&
        !assignment.acceptedAt &&
        ACCEPTABLE_REQUEST_STATUSES.includes(assignment.request.status);
}

function getAssignmentLocation(request) {
    const campusLocation = request.campusLocation;
    if (campusLocation?.name)
        return campusLocation.name;

    const locationParts = [campusLocation?.building, campusLocation?.block].filter(Boolean);
    return locationParts.join(', ') || request.locationText || 'Location unavailable';
}

function AssignmentCard({
    assignment,
    busy,
    onAccept,
    onDecline,
    onViewDetails,
}) {
    const { request } = assignment;
    const responseLabel = assignment.status !== 'ACTIVE'
        ? formatEnumLabel(assignment.status)
        : assignment.acceptedAt
            ? 'Accepted'
            : 'Awaiting response';
    const responseTone = assignment.status !== 'ACTIVE'
        ? assignment.status
        : assignment.acceptedAt
            ? 'ACTIVE'
            : 'UNDER_REVIEW';
    const canAccept = isAwaitingResponse(assignment);
    const canDecline = canAccept && request.status === 'ASSIGNED';

    return (
        <article className="flex min-w-0 flex-col rounded-2xl border border-[#e0ebe5] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                    value={request.status}
                    label={`Request: ${formatEnumLabel(request.status)}`}
                />
                <StatusBadge value={request.priority} label={formatEnumLabel(request.priority)} />
                <StatusBadge
                    value={assignment.status}
                    label={`Assignment status: ${formatEnumLabel(assignment.status)}`}
                />
                <StatusBadge
                    value={responseTone}
                    label={`Response: ${responseLabel}`}
                />
            </div>

            <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">
                {request.referenceNumber}
            </p>
            <h3 className="mt-1 text-base font-bold leading-6 text-[#0f233a]">{request.title}</h3>

            <dl className="mt-4 grid gap-3 border-t border-[#eaf1ed] pt-4 text-sm sm:grid-cols-2">
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Category</dt>
                    <dd className="mt-1 font-medium text-[#0f233a]">{request.category?.name || 'Uncategorized'}</dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Service team</dt>
                    <dd className="mt-1 font-medium text-[#0f233a]">{assignment.serviceTeam?.name || 'Team unavailable'}</dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Location</dt>
                    <dd className="mt-1 flex items-start gap-1.5 font-medium text-[#0f233a]">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
                        {getAssignmentLocation(request)}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Submitted</dt>
                    <dd className="mt-1 flex items-start gap-1.5 font-medium text-[#0f233a]">
                        <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]" aria-hidden="true" />
                        {formatDateTime(request.submittedAt)}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Assigned on</dt>
                    <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(assignment.assignedAt)}</dd>
                </div>
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                        {assignment.acceptedAt ? 'Accepted on' : 'Assignment response'}
                    </dt>
                    <dd className="mt-1 font-medium text-[#0f233a]">
                        {assignment.acceptedAt ? formatDateTime(assignment.acceptedAt) : responseLabel}
                    </dd>
                </div>
            </dl>

            <div className="mt-auto flex flex-wrap gap-2 pt-5">
                <button
                    type="button"
                    onClick={() => onViewDetails(assignment)}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#d6e0e6] px-3.5 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b533b]"
                >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Details
                </button>
                {canAccept && (
                    <button
                        type="button"
                        onClick={() => onAccept(assignment)}
                        disabled={busy}
                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0b533b] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#08422f] disabled:cursor-wait disabled:opacity-60"
                    >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Accept
                    </button>
                )}
                {canDecline && (
                    <button
                        type="button"
                        onClick={() => onDecline(assignment)}
                        disabled={busy}
                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-200 px-3.5 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                    >
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        Decline
                    </button>
                )}
            </div>
        </article>
    );
}

function AssignmentSection({
    id,
    title,
    description,
    assignments,
    emptyMessage,
    busy,
    onAccept,
    onDecline,
    onViewDetails,
}) {
    return (
        <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                    <h2 id={`${id}-title`} className="text-lg font-bold text-[#0f233a]">{title}</h2>
                    <p className="mt-1 text-sm text-[#5d7080]">{description}</p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#4f6272] ring-1 ring-[#e0ebe5]">
                    {assignments.length}
                </span>
            </div>
            {assignments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#cddcd4] bg-white px-4 py-5 text-sm text-[#5d7080]">
                    {emptyMessage}
                </p>
            ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                    {assignments.map((assignment) => (
                        <AssignmentCard
                            key={assignment.id}
                            assignment={assignment}
                            busy={busy}
                            onAccept={onAccept}
                            onDecline={onDecline}
                            onViewDetails={onViewDetails}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

export function TechnicianWorkspace({ user, onSignOut }) {
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [actionError, setActionError] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [processingAssignmentId, setProcessingAssignmentId] = useState(null);
    const [acceptTarget, setAcceptTarget] = useState(null);
    const [declineTarget, setDeclineTarget] = useState(null);
    const [declineReason, setDeclineReason] = useState('');
    const [declineError, setDeclineError] = useState('');
    const [selectedAssignment, setSelectedAssignment] = useState(null);
    const [workUpdates, setWorkUpdates] = useState([]);
    const [clarifications, setClarifications] = useState([]);
    const [workLoading, setWorkLoading] = useState(false);
    const [workError, setWorkError] = useState('');
    const [workSuccess, setWorkSuccess] = useState('');
    const [workNote, setWorkNote] = useState('');
    const [workProgress, setWorkProgress] = useState('');
    const [workTime, setWorkTime] = useState('');
    const [workInternal, setWorkInternal] = useState(false);
    const [workSubmitting, setWorkSubmitting] = useState(false);
    const [clarificationQuestion, setClarificationQuestion] = useState('');
    const [clarificationError, setClarificationError] = useState('');
    const [clarificationSubmitting, setClarificationSubmitting] = useState(false);
    const [resolutions, setResolutions] = useState([]);
    const [resolutionError, setResolutionError] = useState('');
    const [resolutionSuccess, setResolutionSuccess] = useState('');
    const [resolutionProblem, setResolutionProblem] = useState('');
    const [resolutionWork, setResolutionWork] = useState('');
    const [resolutionOutcome, setResolutionOutcome] = useState('');
    const [resolutionNotes, setResolutionNotes] = useState('');
    const [resolutionSubmitting, setResolutionSubmitting] = useState(false);

    const loadWorkAndClarifications = async (requestId) => {
        setWorkLoading(true);
        setWorkError('');
        try {
            const [workData, clarificationData, resolutionData] = await Promise.all([
                assignmentApi.listWorkUpdates(requestId),
                assignmentApi.listClarifications(requestId),
                assignmentApi.listResolutions(requestId),
            ]);
            setWorkUpdates(workData.items ?? []);
            setClarifications(Array.isArray(clarificationData) ? clarificationData : []);
            setResolutions(Array.isArray(resolutionData) ? resolutionData : []);
        }
        catch (error) {
            setWorkError(getApiErrorMessage(error));
        }
        finally {
            setWorkLoading(false);
        }
    };

    useEffect(() => {
        if (!selectedAssignment)
            return undefined;
        // Async load: state updates happen after the requests settle.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadWorkAndClarifications(selectedAssignment.request.id);
        return undefined;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedAssignment?.id]);

    const closeAssignmentDetails = () => {
        setSelectedAssignment(null);
        setWorkUpdates([]);
        setClarifications([]);
        setWorkError('');
        setWorkSuccess('');
        setWorkNote('');
        setWorkProgress('');
        setWorkTime('');
        setWorkInternal(false);
        setClarificationQuestion('');
        setClarificationError('');
        setResolutions([]);
        setResolutionError('');
        setResolutionSuccess('');
        setResolutionProblem('');
        setResolutionWork('');
        setResolutionOutcome('');
        setResolutionNotes('');
    };

    const submitWorkUpdate = async (event) => {
        event.preventDefault();
        setWorkError('');
        setWorkSuccess('');
        let payload;
        try {
            payload = buildWorkUpdatePayload({
                note: workNote,
                progressStatus: workProgress,
                timeSpentMinutes: workTime,
                isInternal: workInternal,
            });
        }
        catch (error) {
            setWorkError(error.message);
            return;
        }
        setWorkSubmitting(true);
        try {
            await assignmentApi.createWorkUpdate(selectedAssignment.request.id, payload);
            setWorkSuccess('Work update recorded.');
            setWorkNote('');
            setWorkProgress('');
            setWorkTime('');
            await loadWorkAndClarifications(selectedAssignment.request.id);
            setRefreshKey((value) => value + 1);
        }
        catch (error) {
            setWorkError(getApiErrorMessage(error));
        }
        finally {
            setWorkSubmitting(false);
        }
    };

    const submitClarification = async (event) => {
        event.preventDefault();
        setClarificationError('');
        let payload;
        try {
            payload = buildClarificationPayload(clarificationQuestion);
        }
        catch (error) {
            setClarificationError(error.message);
            return;
        }
        setClarificationSubmitting(true);
        try {
            await assignmentApi.createClarification(selectedAssignment.request.id, payload);
            setSuccess(`Clarification requested for ${selectedAssignment.request.referenceNumber}.`);
            setRefreshKey((value) => value + 1);
            closeAssignmentDetails();
        }
        catch (error) {
            setClarificationError(getApiErrorMessage(error));
        }
        finally {
            setClarificationSubmitting(false);
        }
    };

    const submitResolution = async (event) => {
        event.preventDefault();
        setResolutionError('');
        setResolutionSuccess('');
        let payload;
        try {
            payload = buildResolutionPayload({
                problemIdentified: resolutionProblem,
                workCompleted: resolutionWork,
                outcome: resolutionOutcome,
                notes: resolutionNotes,
            });
        }
        catch (error) {
            setResolutionError(error.message);
            return;
        }
        setResolutionSubmitting(true);
        try {
            await assignmentApi.submitResolution(selectedAssignment.request.id, payload);
            setResolutionSuccess('Resolution submitted for review.');
            setResolutionProblem('');
            setResolutionWork('');
            setResolutionOutcome('');
            setResolutionNotes('');
            await loadWorkAndClarifications(selectedAssignment.request.id);
            setRefreshKey((value) => value + 1);
        }
        catch (error) {
            setResolutionError(getApiErrorMessage(error));
        }
        finally {
            setResolutionSubmitting(false);
        }
    };
    const assignmentsRequest = useRef(null);
    const actionLock = useRef(false);

    useEffect(() => {
        let current = true;
        if (!assignmentsRequest.current)
            assignmentsRequest.current = assignmentApi.listMyAssignments();

        assignmentsRequest.current
            .then((items) => {
                if (current) {
                    setAssignments(items);
                    setError('');
                }
            })
            .catch((requestError) => {
                if (current)
                    setError(getApiErrorMessage(requestError));
            })
            .finally(() => {
                if (current)
                    setLoading(false);
            });

        return () => {
            current = false;
        };
    }, [refreshKey]);

    const refreshAssignments = useCallback(() => {
        assignmentsRequest.current = null;
        setLoading(true);
        setError('');
        setRefreshKey((value) => value + 1);
    }, []);

    const awaitingResponse = assignments.filter(isAwaitingResponse);
    const acceptedAssignments = assignments.filter(
        (assignment) =>
            assignment.request.status === 'ASSIGNED' &&
            Boolean(assignment.acceptedAt),
    );
    const activeWork = assignments.filter(
        (assignment) => assignment.request.status === 'IN_PROGRESS',
    );
    const escalatedAssignments = assignments.filter(
        (assignment) => assignment.request.status === 'ESCALATED',
    );
    const otherAssignments = assignments.filter((assignment) =>
        !awaitingResponse.includes(assignment) &&
        !acceptedAssignments.includes(assignment) &&
        !activeWork.includes(assignment) &&
        !escalatedAssignments.includes(assignment),
    );
    const acceptedCount = assignments.filter((assignment) => Boolean(assignment.acceptedAt)).length;

    const sections = [
        {
            id: 'awaiting-response',
            label: 'Awaiting response',
            title: 'Awaiting response',
            description: 'Assignments that need your response.',
            assignments: awaitingResponse,
            emptyMessage: 'No assignments are waiting for your response.',
        },
        {
            id: 'accepted-assignments',
            label: 'Accepted',
            title: 'Accepted assignments',
            description: 'Accepted work that has not moved into active work yet.',
            assignments: acceptedAssignments,
            emptyMessage: 'No accepted assignments are waiting to start.',
        },
        {
            id: 'active-work',
            label: 'Active work',
            title: 'Active work',
            description: 'Requests currently marked in progress.',
            assignments: activeWork,
            emptyMessage: 'No assigned requests are currently in progress.',
        },
        {
            id: 'escalated-work',
            label: 'Escalated',
            title: 'Escalated assignments',
            description: 'Requests escalated for additional attention.',
            assignments: escalatedAssignments,
            emptyMessage: 'No assigned requests are currently escalated.',
        },
        {
            id: 'other-assignments',
            label: 'Other assignments',
            title: 'Other assigned requests',
            description: 'Assigned requests in other workflow states.',
            assignments: otherAssignments,
            emptyMessage: 'No other assigned requests.',
        },
    ];
    const navigationItems = assignments.length
        ? [{ id: 'overview', label: 'Overview' }, ...sections.map(({ id, label }) => ({ id, label }))]
        : [{ id: 'overview', label: 'Overview' }, { id: 'assigned-work', label: 'My assigned work' }];

    const handleAccept = async () => {
        if (!acceptTarget || actionLock.current)
            return;

        const target = acceptTarget;
        actionLock.current = true;
        setProcessingAssignmentId(target.id);
        setActionError('');
        setSuccess('');
        try {
            await assignmentApi.acceptAssignment(target.id);
            setSuccess(`${target.request.referenceNumber} was accepted. Your active work list is being refreshed.`);
            setAcceptTarget(null);
            refreshAssignments();
        }
        catch (requestError) {
            setActionError(getApiErrorMessage(requestError));
        }
        finally {
            actionLock.current = false;
            setProcessingAssignmentId(null);
        }
    };

    const handleDecline = async (event) => {
        event.preventDefault();
        if (!declineTarget || actionLock.current)
            return;

        const reason = declineReason.trim();
        if (reason.length < DECLINE_REASON_MIN_LENGTH) {
            setDeclineError('Enter a reason with at least 5 non-space characters.');
            return;
        }
        if (reason.length > DECLINE_REASON_MAX_LENGTH) {
            setDeclineError('The reason cannot exceed 2000 characters.');
            return;
        }

        const target = declineTarget;
        actionLock.current = true;
        setProcessingAssignmentId(target.id);
        setDeclineError('');
        setActionError('');
        setSuccess('');
        try {
            await assignmentApi.declineAssignment(target.id, { reason });
            setSuccess(`${target.request.referenceNumber} was declined and removed from your active assignment list.`);
            setDeclineTarget(null);
            setDeclineReason('');
            refreshAssignments();
        }
        catch (requestError) {
            setDeclineError(getApiErrorMessage(requestError));
        }
        finally {
            actionLock.current = false;
            setProcessingAssignmentId(null);
        }
    };

    const closeDeclineDialog = () => {
        if (processingAssignmentId)
            return;
        setDeclineTarget(null);
        setDeclineReason('');
        setDeclineError('');
    };

    return (
        <RoleWorkspaceLayout
            eyebrow="Technician workspace"
            title="Assigned work"
            subtitle="Accept assignments, record work and submit resolutions"
            navItems={[
                { href: '#overview', label: 'Dashboard' },
                ...navigationItems.filter(({ id }) => id !== 'overview').map(({ id, label }) => ({ href: `#${id}`, label })),
                { href: '/notifications', label: 'Notifications' },
                { href: '/profile', label: 'Profile' },
                { href: '/profile#account-settings', label: 'Settings' },
            ]}
            searchPlaceholder="Search assignments"
        >
            <main id="overview" className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
                <div className="min-w-0 space-y-6">
                    <section className="scroll-mt-24">
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0b533b]">Technician workspace</p>
                                <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f233a] sm:text-3xl">
                                    Welcome back, {user.fullName}
                                </h1>
                                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#586b7c]">
                                    Review your assigned campus service requests, respond to new work, and track active assignments.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSuccess('');
                                    setActionError('');
                                    refreshAssignments();
                                }}
                                disabled={loading}
                                className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#d6e0e6] bg-white px-4 py-2.5 text-sm font-semibold text-[#0f233a] shadow-sm hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 sm:self-auto"
                            >
                                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                                {loading ? 'Refreshing...' : 'Refresh assignments'}
                            </button>
                        </div>
                    </section>

                    <div className="mb-3 flex justify-end"><NotificationBell /></div>
<ActiveNotices className="mb-4" />
{success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}
                    {actionError && !acceptTarget && <ErrorAlert message={actionError} />}
                    {error && <ErrorAlert message={error} />}
                    {loading && assignments.length > 0 && (
                        <p role="status" className="rounded-xl border border-[#e0ebe5] bg-white px-4 py-3 text-sm text-[#5d7080]">
                            Refreshing your assignment list...
                        </p>
                    )}

                    <section aria-label="Assigned work summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                        <StatCard
                            label="Active assignments"
                            value={assignments.length}
                            subtext="Active assignments returned by CampServe"
                            icon={<ClipboardList className="h-5 w-5" />}
                            accent="navy"
                        />
                        <StatCard
                            label="Awaiting response"
                            value={awaitingResponse.length}
                            subtext="Active assignments requiring a response"
                            icon={<Clock3 className="h-5 w-5" />}
                            accent="amber"
                        />
                        <StatCard
                            label="Accepted assignments"
                            value={acceptedCount}
                            subtext="Assignments with an acceptance recorded"
                            icon={<CheckCircle2 className="h-5 w-5" />}
                            accent="green"
                        />
                        <StatCard
                            label="In progress"
                            value={activeWork.length}
                            subtext="Requests currently marked in progress"
                            icon={<Activity className="h-5 w-5" />}
                            accent="green"
                        />
                        <StatCard
                            label="Escalated"
                            value={escalatedAssignments.length}
                            subtext="Assigned requests requiring extra attention"
                            icon={<AlertTriangle className="h-5 w-5" />}
                            accent="navy"
                        />
                    </section>

                    {loading && assignments.length === 0 ? (
                        <section id="assigned-work" aria-label="Assigned work">
                            <LoadingState label="Loading your assignments..." />
                        </section>
                    ) : error && assignments.length === 0 ? (
                        <section id="assigned-work" className="space-y-3" aria-label="Assigned work">
                            <button
                                type="button"
                                onClick={refreshAssignments}
                                className="rounded-lg border border-[#d6e0e6] bg-white px-3 py-2 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                            >
                                Retry
                            </button>
                        </section>
                    ) : assignments.length === 0 ? (
                        <section id="assigned-work" aria-label="Assigned work">
                            <EmptyState
                                icon={<ClipboardList className="h-6 w-6" />}
                                title="No assignments yet"
                                description="Requests assigned to you will appear here."
                            />
                        </section>
                    ) : (
                        <div className="space-y-7">
                            {sections.map((section) => (
                                <AssignmentSection
                                    key={section.id}
                                    {...section}
                                    busy={Boolean(processingAssignmentId)}
                                    onAccept={(assignment) => {
                                        setActionError('');
                                        setAcceptTarget(assignment);
                                    }}
                                    onDecline={(assignment) => {
                                        setActionError('');
                                        setDeclineError('');
                                        setDeclineReason('');
                                        setDeclineTarget(assignment);
                                    }}
                                    onViewDetails={setSelectedAssignment}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </main>

            <ConfirmDialog
                open={Boolean(acceptTarget)}
                title="Accept assignment?"
                description={acceptTarget
                    ? `Confirm that you can take ${acceptTarget.request.referenceNumber}: ${acceptTarget.request.title}.`
                    : ''}
                confirmLabel={processingAssignmentId ? 'Accepting...' : 'Accept assignment'}
                loading={Boolean(processingAssignmentId)}
                error={acceptTarget ? actionError : ''}
                onConfirm={() => void handleAccept()}
                onCancel={() => {
                    if (!processingAssignmentId)
                        setAcceptTarget(null);
                }}
            />

            <Modal
                open={Boolean(declineTarget)}
                title="Decline assignment"
                subtitle={declineTarget
                    ? `${declineTarget.request.referenceNumber} · ${declineTarget.request.title}`
                    : undefined}
                onClose={closeDeclineDialog}
                maxWidth="max-w-xl"
            >
                {declineTarget && (
                    <form className="space-y-4" onSubmit={(event) => void handleDecline(event)}>
                        <p className="text-sm leading-6 text-[#4f6272]">
                            A reason is required before this assignment can be declined. The Coordinator will receive the response.
                        </p>
                        {declineError && <ErrorAlert message={declineError} />}
                        <div>
                            <label htmlFor="technician-decline-reason" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                                Reason for declining
                            </label>
                            <textarea
                                id="technician-decline-reason"
                                rows={4}
                                maxLength={DECLINE_REASON_MAX_LENGTH}
                                value={declineReason}
                                onChange={(event) => {
                                    setDeclineReason(event.target.value);
                                    setDeclineError('');
                                }}
                                disabled={Boolean(processingAssignmentId)}
                                aria-describedby="technician-decline-reason-help"
                                className="w-full rounded-xl border border-[#d6e0e6] bg-white p-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                                placeholder="Explain why you cannot take this assignment."
                            />
                            <p id="technician-decline-reason-help" className="mt-1 text-xs text-[#6d7f8e]">
                                Enter at least {DECLINE_REASON_MIN_LENGTH} non-space characters, up to {DECLINE_REASON_MAX_LENGTH}.
                                <span className="ml-1">{declineReason.length}/{DECLINE_REASON_MAX_LENGTH}</span>
                            </p>
                        </div>
                        <div className="flex flex-col-reverse gap-2 border-t border-[#eaf1ed] pt-4 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={closeDeclineDialog}
                                disabled={Boolean(processingAssignmentId)}
                                className="rounded-xl border border-[#d6e0e6] px-4 py-2.5 text-sm font-semibold text-[#0f233a] hover:bg-slate-50 disabled:opacity-60"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={Boolean(processingAssignmentId)}
                                className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-800 disabled:cursor-wait disabled:opacity-60"
                            >
                                {processingAssignmentId ? 'Declining...' : 'Decline assignment'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            <Modal
                open={Boolean(selectedAssignment)}
                title={selectedAssignment
                    ? `${selectedAssignment.request.referenceNumber} · ${selectedAssignment.request.title}`
                    : 'Assignment details'}
                subtitle="Request details and technician assignment status"
                onClose={closeAssignmentDetails}
                maxWidth="max-w-2xl"
            >
                {selectedAssignment && (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                                value={selectedAssignment.request.status}
                                label={`Request: ${formatEnumLabel(selectedAssignment.request.status)}`}
                            />
                            <StatusBadge
                                value={selectedAssignment.request.priority}
                                label={formatEnumLabel(selectedAssignment.request.priority)}
                            />
                            <StatusBadge
                                value={selectedAssignment.status}
                                label={`Assignment status: ${formatEnumLabel(selectedAssignment.status)}`}
                            />
                            <StatusBadge
                                value={selectedAssignment.status === 'ACTIVE'
                                    ? selectedAssignment.acceptedAt ? 'ACTIVE' : 'UNDER_REVIEW'
                                    : selectedAssignment.status}
                                label={`Response: ${selectedAssignment.acceptedAt ? 'Accepted' : 'Awaiting response'}`}
                            />
                        </div>

                        <section className="rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Request description</h3>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#0f233a]">
                                {selectedAssignment.request.description || 'No description provided.'}
                            </p>
                        </section>

                        <dl className="grid gap-x-5 gap-y-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Category</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{selectedAssignment.request.category?.name || 'Uncategorized'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Service team</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{selectedAssignment.serviceTeam?.name || 'Team unavailable'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Location</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{getAssignmentLocation(selectedAssignment.request)}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Submitted</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(selectedAssignment.request.submittedAt)}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Assigned on</dt>
                                <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(selectedAssignment.assignedAt)}</dd>
                            </div>
                            {selectedAssignment.acceptedAt && (
                                <div>
                                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Accepted on</dt>
                                    <dd className="mt-1 font-medium text-[#0f233a]">{formatDateTime(selectedAssignment.acceptedAt)}</dd>
                                </div>
                            )}
                        </dl>

                        {selectedAssignment.assignmentNote && (
                            <section className="rounded-xl border border-[#e5eeea] p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Assignment note</h3>
                                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#3e5263]">
                                    {selectedAssignment.assignmentNote}
                                </p>
                            </section>
                        )}

                        {canRecordWork(selectedAssignment) && (
                            <section className="rounded-xl border border-[#e5eeea] p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Record work progress</h3>
                                {workSuccess && <SuccessBanner message={workSuccess} onDismiss={() => setWorkSuccess('')} />}
                                {workError && <ErrorAlert message={workError} />}
                                <form className="mt-3 space-y-3" onSubmit={(event) => void submitWorkUpdate(event)}>
                                    <div>
                                        <label htmlFor="technician-work-note" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Work performed *</label>
                                        <textarea id="technician-work-note" rows={3} maxLength={4000} value={workNote} onChange={(event) => setWorkNote(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" placeholder="Describe the inspection, action taken, or result." />
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="technician-work-progress" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Progress state</label>
                                            <select id="technician-work-progress" value={workProgress} onChange={(event) => setWorkProgress(event.target.value)} className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]">
                                                <option value="">No progress flag</option>
                                                {WORK_PROGRESS_OPTIONS.map((option) => (<option key={option} value={option}>{formatEnumLabel(option)}</option>))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="technician-work-time" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Time spent (minutes)</label>
                                            <input id="technician-work-time" type="number" min="1" max="1440" value={workTime} onChange={(event) => setWorkTime(event.target.value)} className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]" />
                                        </div>
                                    </div>
                                    <label className="flex items-center gap-2 text-xs font-medium text-[#0f233a]">
                                        <input type="checkbox" checked={workInternal} onChange={(event) => setWorkInternal(event.target.checked)} className="accent-[#0b533b]" />
                                        Internal note (hidden from the requester)
                                    </label>
                                    <div className="flex justify-end">
                                        <button type="submit" disabled={workSubmitting} className="rounded-xl bg-[#0b533b] px-4 py-2 text-xs font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
                                            {workSubmitting ? 'Recording...' : 'Record work update'}
                                        </button>
                                    </div>
                                </form>
                            </section>
                        )}

                        {canSubmitResolution(selectedAssignment) && (
                            <section className="rounded-xl border border-[#e5eeea] p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Submit resolution</h3>
                                {resolutionSuccess && <SuccessBanner message={resolutionSuccess} onDismiss={() => setResolutionSuccess('')} />}
                                {resolutionError && <ErrorAlert message={resolutionError} />}
                                <form className="mt-3 space-y-3" onSubmit={(event) => void submitResolution(event)}>
                                    <div>
                                        <label htmlFor="technician-resolution-problem" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Problem identified *</label>
                                        <textarea id="technician-resolution-problem" rows={2} maxLength={4000} value={resolutionProblem} onChange={(event) => setResolutionProblem(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                                    </div>
                                    <div>
                                        <label htmlFor="technician-resolution-work" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Work completed *</label>
                                        <textarea id="technician-resolution-work" rows={2} maxLength={4000} value={resolutionWork} onChange={(event) => setResolutionWork(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                                    </div>
                                    <div>
                                        <label htmlFor="technician-resolution-outcome" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Final outcome *</label>
                                        <textarea id="technician-resolution-outcome" rows={2} maxLength={2000} value={resolutionOutcome} onChange={(event) => setResolutionOutcome(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                                    </div>
                                    <div>
                                        <label htmlFor="technician-resolution-notes" className="mb-1.5 block text-xs font-semibold text-[#0f233a]">Notes</label>
                                        <textarea id="technician-resolution-notes" rows={2} maxLength={4000} value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                                    </div>
                                    <div className="flex justify-end">
                                        <button type="submit" disabled={resolutionSubmitting} className="rounded-xl bg-[#0b533b] px-4 py-2 text-xs font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
                                            {resolutionSubmitting ? 'Submitting...' : 'Submit resolution for review'}
                                        </button>
                                    </div>
                                </form>
                            </section>
                        )}

                        <section className="rounded-xl border border-[#e5eeea] p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Resolution history</h3>
                            {resolutions.length === 0 ? <p className="mt-2 text-sm text-[#5d7080]">No resolutions submitted.</p> : (
                                <ol className="mt-3 space-y-2">
                                    {resolutions.map((entry) => (
                                        <li key={entry.id} className="rounded-xl bg-[#f8fbf9] p-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <StatusBadge value={entry.status} />
                                                <span className="text-xs text-[#5d7080]">{formatDateTime(entry.submittedAt)}</span>
                                            </div>
                                            <p className="mt-1.5 text-sm font-semibold text-[#0f233a]">{entry.outcome}</p>
                                            <p className="mt-1 text-xs text-[#5d7080]">Problem: {entry.problemIdentified}</p>
                                            <p className="mt-1 text-xs text-[#5d7080]">Work: {entry.workCompleted}</p>
                                            {entry.notes && <p className="mt-1 text-xs text-[#5d7080]">Notes: {entry.notes}</p>}
                                            {entry.reviewReason && <p className="mt-1 text-xs text-red-700">Review: {entry.reviewReason}</p>}
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>

                        <section className="rounded-xl border border-[#e5eeea] p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Work updates</h3>
                            {workLoading ? <LoadingState label="Loading work updates..." /> : workUpdates.length === 0 ? <p className="mt-2 text-sm text-[#5d7080]">No work updates recorded yet.</p> : (
                                <ol className="mt-3 space-y-2">
                                    {workUpdates.map((entry) => (
                                        <li key={entry.id} className="rounded-xl bg-[#f8fbf9] p-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {entry.progressStatus && <StatusBadge value={entry.progressStatus} />}
                                                {entry.isInternal && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">Internal</span>}
                                                {entry.timeSpentMinutes ? <span className="text-[11px] text-[#5d7080]">{entry.timeSpentMinutes} min</span> : null}
                                            </div>
                                            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-5 text-[#3e5263]">{entry.note}</p>
                                            <p className="mt-1 text-xs text-[#5d7080]">{entry.author?.fullName || 'Technician'} - {formatDateTime(entry.createdAt)}</p>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>

                        <section className="rounded-xl border border-[#e5eeea] p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">Clarifications</h3>
                            {canRequestClarification(selectedAssignment, clarifications.some((entry) => entry.status === 'OPEN')) && (
                                <form className="mt-2 space-y-2" onSubmit={(event) => void submitClarification(event)}>
                                    {clarificationError && <ErrorAlert message={clarificationError} />}
                                    <label htmlFor="technician-clarification" className="block text-xs font-semibold text-[#0f233a]">Information needed *</label>
                                    <textarea id="technician-clarification" rows={3} maxLength={2000} value={clarificationQuestion} onChange={(event) => setClarificationQuestion(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" placeholder="Ask the requester for the details you need." />
                                    <div className="flex justify-end">
                                        <button type="submit" disabled={clarificationSubmitting} className="rounded-xl bg-[#0b533b] px-4 py-2 text-xs font-bold text-white hover:bg-[#08422f] disabled:opacity-60">
                                            {clarificationSubmitting ? 'Requesting...' : 'Request clarification'}
                                        </button>
                                    </div>
                                </form>
                            )}
                            {workLoading ? <LoadingState label="Loading clarifications..." /> : clarifications.length === 0 ? <p className="mt-2 text-sm text-[#5d7080]">No clarification requests.</p> : (
                                <ul className="mt-3 space-y-2">
                                    {clarifications.map((entry) => (
                                        <li key={entry.id} className="rounded-xl bg-[#f8fbf9] p-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <StatusBadge value={entry.status} />
                                                <span className="text-xs text-[#5d7080]">{formatDateTime(entry.createdAt)}</span>
                                            </div>
                                            <p className="mt-1.5 text-sm font-semibold text-[#0f233a]">{entry.question}</p>
                                            {entry.response ? <p className="mt-1 rounded-lg bg-white p-2 text-sm leading-5 text-[#234d3d]">Response: {entry.response}</p> : <p className="mt-1 text-xs text-[#5d7080]">Awaiting requester response.</p>}
                                            {entry.respondedAt && <p className="mt-1 text-xs text-[#5d7080]">Answered {formatDateTime(entry.respondedAt)}{entry.respondedBy?.fullName ? ` by ${entry.respondedBy.fullName}` : ''}</p>}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <div className="flex justify-end border-t border-[#eaf1ed] pt-4">
                            <button
                                type="button"
                                onClick={closeAssignmentDetails}
                                className="rounded-xl border border-[#d6e0e6] px-4 py-2.5 text-sm font-semibold text-[#0f233a] hover:bg-slate-50"
                            >
                                Close details
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </RoleWorkspaceLayout>
    );
}
