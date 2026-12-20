import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  MapPin,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import { assignmentApi } from '@/services/assignmentApi';
import ActiveNotices from '@/components/notices/ActiveNotices';
import { getApiErrorMessage } from '@/services/api';
import {
  buildClarificationPayload,
  buildWorkUpdatePayload,
} from '@/utils/workActions';
import { buildResolutionPayload } from '@/utils/resolutionActions';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  StatusBadge,
  SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
import { formatDisplayName } from '@/utils/format';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import WelcomeBanner from '@/components/dashboard/WelcomeBanner';
import QuickActions from '@/components/dashboard/QuickActions';
import RecentNotificationsCard from '@/components/notifications/RecentNotificationsCard';
import StatCard from '@/components/ui/StatCard';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';

const ACCEPTABLE_REQUEST_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'];
const DECLINE_REASON_MIN_LENGTH = 5;
const DECLINE_REASON_MAX_LENGTH = 2000;

function isAwaitingResponse(assignment) {
  return (
    assignment.status === 'ACTIVE' &&
    !assignment.acceptedAt &&
    ACCEPTABLE_REQUEST_STATUSES.includes(assignment.request.status)
  );
}

function getAssignmentLocation(request) {
  const campusLocation = request.campusLocation;
  if (campusLocation?.name) return campusLocation.name;
  const locationParts = [campusLocation?.building, campusLocation?.block].filter(Boolean);
  return locationParts.join(', ') || request.locationText || 'Location unavailable';
}

export function AssignmentCard({
  assignment,
  busy,
  onAccept,
  onDecline,
  onViewDetails,
}) {
  const { request } = assignment;
  const responseLabel =
    assignment.status !== 'ACTIVE'
      ? formatEnumLabel(assignment.status)
      : assignment.acceptedAt
        ? 'Accepted'
        : 'Awaiting response';
  const responseTone =
    assignment.status !== 'ACTIVE'
      ? assignment.status
      : assignment.acceptedAt
        ? 'ACTIVE'
        : 'UNDER_REVIEW';
  const canAccept = isAwaitingResponse(assignment);
  const canDecline = canAccept && request.status === 'ASSIGNED';

  return (
    <article className="surface-card-interactive inu-notif-enter flex min-w-0 flex-col p-5">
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
        <StatusBadge value={responseTone} label={`Response: ${responseLabel}`} />
      </div>

      <p className="mt-4 font-mono text-xs font-semibold text-[#0b533b]">
        {request.referenceNumber}
      </p>
      <h3 className="mt-1 text-base font-bold leading-6 text-[#0f233a]">
        {request.title}
      </h3>

      <dl className="mt-4 grid gap-3 border-t border-[#eaf1ed] pt-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
            Category
          </dt>
          <dd className="mt-1 font-medium text-[#0f233a]">
            {request.category?.name || 'Uncategorized'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
            Service team
          </dt>
          <dd className="mt-1 font-medium text-[#0f233a]">
            {assignment.serviceTeam?.name || 'Team unavailable'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
            Location
          </dt>
          <dd className="mt-1 flex items-start gap-1.5 font-medium text-[#0f233a]">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]"
              aria-hidden="true"
            />
            {getAssignmentLocation(request)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
            Submitted
          </dt>
          <dd className="mt-1 flex items-start gap-1.5 font-medium text-[#0f233a] tabular-nums">
            <CalendarDays
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b533b]"
              aria-hidden="true"
            />
            {formatDateTime(request.submittedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
            Assigned on
          </dt>
          <dd className="mt-1 font-medium text-[#0f233a] tabular-nums">
            {formatDateTime(assignment.assignedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
            {assignment.acceptedAt ? 'Accepted on' : 'Assignment response'}
          </dt>
          <dd className="mt-1 font-medium text-[#0f233a] tabular-nums">
            {assignment.acceptedAt ? formatDateTime(assignment.acceptedAt) : responseLabel}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <button
          type="button"
          onClick={() => onViewDetails(assignment)}
          className="btn-press inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#d6e0e6] bg-white px-3.5 py-2 text-sm font-semibold text-[#0f233a] transition hover:bg-slate-50"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          Details
        </button>
        {canAccept && (
          <button
            type="button"
            onClick={() => onAccept(assignment)}
            disabled={busy}
            className="btn-press inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-3.5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#043F30] active:bg-[#032B21] disabled:cursor-wait disabled:opacity-60"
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
            className="btn-press inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Decline
          </button>
        )}
      </div>
    </article>
  );
}

export function AssignmentSection({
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
          <h2 id={`${id}-title`} className="text-lg font-bold text-[#0f233a]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-[#5d7080]">{description}</p>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#4f6272] ring-1 ring-[#e0ebe5] tabular-nums">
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

export function TechnicianWorkspace({ user }) {
  const [assignments, setAssignments] = useState([]);
  const [search, setSearch] = useState('');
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

  const assignmentsRequest = useRef(null);
  const actionLock = useRef(false);
  const workSeqRef = useRef(0);

  const loadWorkAndClarifications = useCallback(async (requestId) => {
    const seq = ++workSeqRef.current;
    try {
      const [workData, clarificationData, resolutionData] = await Promise.all([
        assignmentApi.listWorkUpdates(requestId),
        assignmentApi.listClarifications(requestId),
        assignmentApi.listResolutions(requestId),
      ]);
      if (seq !== workSeqRef.current) return;
      setWorkUpdates(workData?.items ?? []);
      setClarifications(Array.isArray(clarificationData) ? clarificationData : []);
      setResolutions(Array.isArray(resolutionData) ? resolutionData : []);
    } catch (loadErr) {
      if (seq !== workSeqRef.current) return;
      setWorkError(getApiErrorMessage(loadErr));
    } finally {
      if (seq === workSeqRef.current) {
        setWorkLoading(false);
      }
    }
  }, []);

  const selectedAssignmentId = selectedAssignment?.id ?? null;
  const selectedRequestId = selectedAssignment?.request?.id ?? null;

  useEffect(() => {
    if (!selectedRequestId) return undefined;
    const seq = ++workSeqRef.current;
    let cancelled = false;

    (async () => {
      const [workData, clarificationData, resolutionData] = await Promise.all([
        assignmentApi.listWorkUpdates(selectedRequestId),
        assignmentApi.listClarifications(selectedRequestId),
        assignmentApi.listResolutions(selectedRequestId),
      ]);
      if (cancelled || seq !== workSeqRef.current) return;
      setWorkUpdates(workData?.items ?? []);
      setClarifications(Array.isArray(clarificationData) ? clarificationData : []);
      setResolutions(Array.isArray(resolutionData) ? resolutionData : []);
    })()
      .catch((loadErr) => {
        if (!cancelled && seq === workSeqRef.current) {
          setWorkError(getApiErrorMessage(loadErr));
        }
      })
      .finally(() => {
        if (!cancelled && seq === workSeqRef.current) {
          setWorkLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedAssignmentId, selectedRequestId]);

  const closeAssignmentDetails = () => {
    workSeqRef.current += 1;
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
    if (!selectedAssignment) return;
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
    } catch (err) {
      setWorkError(err.message);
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
    } catch (err) {
      setWorkError(getApiErrorMessage(err));
    } finally {
      setWorkSubmitting(false);
    }
  };

  const submitClarification = async (event) => {
    event.preventDefault();
    if (!selectedAssignment) return;
    setClarificationError('');
    let payload;
    try {
      payload = buildClarificationPayload(clarificationQuestion);
    } catch (err) {
      setClarificationError(err.message);
      return;
    }
    setClarificationSubmitting(true);
    try {
      await assignmentApi.createClarification(selectedAssignment.request.id, payload);
      setSuccess(
        `Clarification requested for ${selectedAssignment.request.referenceNumber}.`,
      );
      setRefreshKey((value) => value + 1);
      closeAssignmentDetails();
    } catch (err) {
      setClarificationError(getApiErrorMessage(err));
    } finally {
      setClarificationSubmitting(false);
    }
  };

  const submitResolution = async (event) => {
    event.preventDefault();
    if (!selectedAssignment) return;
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
    } catch (err) {
      setResolutionError(err.message);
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
    } catch (err) {
      setResolutionError(getApiErrorMessage(err));
    } finally {
      setResolutionSubmitting(false);
    }
  };

  useEffect(() => {
    let current = true;
    if (!assignmentsRequest.current) {
      assignmentsRequest.current = assignmentApi.listMyAssignments();
    }

    assignmentsRequest.current
      .then((items) => {
        if (current) {
          setAssignments(Array.isArray(items) ? items : []);
          setError('');
        }
      })
      .catch((requestError) => {
        if (current) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (current) setLoading(false);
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

  const filteredAssignments = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return assignments;
    return assignments.filter((assignment) =>
      [
        assignment.request?.referenceNumber,
        assignment.request?.title,
        assignment.request?.category?.name,
        assignment.request?.locationText,
        assignment.serviceTeam?.name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [assignments, search]);

  const awaitingResponse = filteredAssignments.filter(isAwaitingResponse);
  const acceptedAssignments = filteredAssignments.filter(
    (assignment) =>
      assignment.request.status === 'ASSIGNED' && Boolean(assignment.acceptedAt),
  );
  const activeWork = filteredAssignments.filter(
    (assignment) => assignment.request.status === 'IN_PROGRESS',
  );
  const escalatedAssignments = filteredAssignments.filter(
    (assignment) => assignment.request.status === 'ESCALATED',
  );
  const otherAssignments = filteredAssignments.filter(
    (assignment) =>
      !awaitingResponse.includes(assignment) &&
      !acceptedAssignments.includes(assignment) &&
      !activeWork.includes(assignment) &&
      !escalatedAssignments.includes(assignment),
  );
  const acceptedCount = assignments.filter((a) => Boolean(a.acceptedAt)).length;
  const recentAssignments = useMemo(
    () =>
      [...filteredAssignments]
        .sort(
          (a, b) =>
            new Date(b.assignedAt || b.request?.submittedAt || 0).getTime() -
            new Date(a.assignedAt || a.request?.submittedAt || 0).getTime(),
        )
        .slice(0, 5),
    [filteredAssignments],
  );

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
    ? [
        { id: 'overview', label: 'Overview' },
        ...sections.map(({ id, label }) => ({ id, label })),
      ]
    : [
        { id: 'overview', label: 'Overview' },
        { id: 'assigned-work', label: 'My assigned work' },
      ];

  const handleAccept = async () => {
    if (!acceptTarget || actionLock.current) return;
    const target = acceptTarget;
    actionLock.current = true;
    setProcessingAssignmentId(target.id);
    setActionError('');
    setSuccess('');
    try {
      await assignmentApi.acceptAssignment(target.id);
      setSuccess(
        `${target.request.referenceNumber} was accepted. Your active work list is being refreshed.`,
      );
      setAcceptTarget(null);
      refreshAssignments();
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError));
    } finally {
      actionLock.current = false;
      setProcessingAssignmentId(null);
    }
  };

  const handleDecline = async (event) => {
    event.preventDefault();
    if (!declineTarget || actionLock.current) return;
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
      setSuccess(
        `${target.request.referenceNumber} was declined and removed from your active assignment list.`,
      );
      setDeclineTarget(null);
      setDeclineReason('');
      refreshAssignments();
    } catch (requestError) {
      setDeclineError(getApiErrorMessage(requestError));
    } finally {
      actionLock.current = false;
      setProcessingAssignmentId(null);
    }
  };

  const closeDeclineDialog = () => {
    if (processingAssignmentId) return;
    setDeclineTarget(null);
    setDeclineReason('');
    setDeclineError('');
  };

  const openAssignmentDetails = (assignment) => {
    if (assignment?.id !== selectedAssignment?.id) {
      setWorkLoading(true);
      setWorkError('');
    }
    setSelectedAssignment(assignment);
  };

  return (
    <RoleWorkspaceLayout
      eyebrow="Technician workspace"
      title="Assigned work"
      subtitle="Accept assignments, record work and submit resolutions"
      navItems={[
        { href: '#overview', label: 'Dashboard' },
        ...navigationItems
          .filter(({ id }) => id !== 'overview')
          .map(({ id, label }) => ({ href: `#${id}`, label })),
        { href: '/notifications', label: 'Notifications' },
        { href: '/profile', label: 'My Profile' },
        { href: '/settings', label: 'Settings' },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search assignments"
    >
      <main id="overview" className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <div className="min-w-0 space-y-6">
          <WelcomeBanner
            eyebrow="Technician workspace"
            title={`Welcome back, ${formatDisplayName(user.fullName)}`}
            description="Review your assigned campus service requests, respond to new work, and track active assignments."
            actions={
              <>
                <a
                  href={
                    awaitingResponse.length > 0 ? '#awaiting-response' : '#active-work'
                  }
                  className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
                >
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  {awaitingResponse.length > 0
                    ? `Awaiting response (${awaitingResponse.length})`
                    : 'Active work'}
                </a>
                <Button
                  variant="banner"
                  icon={RefreshCw}
                  onClick={() => {
                    setSuccess('');
                    setActionError('');
                    refreshAssignments();
                  }}
                  disabled={loading}
                  className="btn-press"
                >
                  {loading ? 'Refreshing...' : 'Refresh assignments'}
                </Button>
              </>
            }
          />

          <div id="quick-actions" className="scroll-mt-24">
            <QuickActions
              actions={[
                {
                  label: 'Awaiting response',
                  description: 'Accept or decline newly assigned work',
                  icon: Clock3,
                  to: '#awaiting-response',
                },
                {
                  label: 'Active work queue',
                  description: 'Record progress updates and submit resolutions',
                  icon: Activity,
                  to: '#active-work',
                },
                {
                  label: 'Notifications',
                  description: 'Review assignment and clarification alerts',
                  icon: Bell,
                  to: '/notifications',
                },
                {
                  label: 'Profile and security',
                  description: 'Review account details and password',
                  icon: UserRound,
                  to: '/profile',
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
          {actionError && !acceptTarget && (
            <div className="inu-notif-enter">
              <ErrorAlert message={actionError} />
            </div>
          )}
          {error && (
            <div className="inu-notif-enter">
              <ErrorAlert message={error} />
            </div>
          )}

          <section
            aria-label="Assigned work summary"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 [&>*]:inu-notif-enter [&>*]:tabular-nums"
          >
            <StatCard
              label="Active assignments"
              value={loading ? 'â€”' : assignments.length}
              hint="Total active assignments"
              icon={ClipboardList}
              tone="slate"
            />
            <StatCard
              label="Awaiting response"
              value={loading ? 'â€”' : awaitingResponse.length}
              hint="Requiring accept or decline"
              icon={Clock3}
              tone="amber"
            />
            <StatCard
              label="Accepted"
              value={loading ? 'â€”' : acceptedCount}
              hint="Accepted by you"
              icon={CheckCircle2}
              tone="green"
            />
            <StatCard
              label="In progress"
              value={loading ? 'â€”' : activeWork.length}
              hint="Currently being worked"
              icon={Activity}
              tone="sky"
            />
            <StatCard
              label="Escalated"
              value={loading ? 'â€”' : escalatedAssignments.length}
              hint="Flagged for extra attention"
              icon={AlertTriangle}
              tone="rose"
            />
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.55fr_0.75fr]">
            <section className="surface-card min-w-0 overflow-hidden">
              {loading && assignments.length > 0 && (
                <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
              )}
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-sm font-bold text-[#10233F]">Recent Assigned Work</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Latest service requests assigned to your queue
                  </p>
                </div>
                <a href="#awaiting-response" className="link text-xs">
                  View All
                </a>
              </div>
              {loading && recentAssignments.length === 0 ? (
                <LoadingState label="Loading recent assignments..." />
              ) : recentAssignments.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-6 w-6" />}
                  title="No assigned work"
                  description="Requests assigned to you will appear here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-shell min-w-[620px] text-xs">
                    <thead>
                      <tr>
                        <th className="px-5 py-3">Reference</th>
                        <th className="px-5 py-3">Request</th>
                        <th className="px-5 py-3">Team</th>
                        <th className="px-5 py-3">Priority</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentAssignments.map((assignment) => (
                        <tr key={assignment.id} className="text-[#10233F]">
                          <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#064E3B]">
                            {assignment.request?.referenceNumber}
                          </td>
                          <td className="max-w-[200px] truncate px-5 py-3 font-semibold">
                            {assignment.request?.title}
                          </td>
                          <td className="px-5 py-3 text-[#64748B]">
                            {assignment.serviceTeam?.name || 'â€”'}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge
                              value={assignment.request?.priority}
                              label={formatEnumLabel(assignment.request?.priority)}
                            />
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge
                              value={assignment.request?.status}
                              label={formatEnumLabel(assignment.request?.status)}
                            />
                          </td>
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => openAssignmentDetails(assignment)}
                              className="btn-press inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#DCE5E0] bg-white px-2.5 py-1.5 font-semibold text-[#064E3B] transition hover:bg-[#EAF5EF]"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <RecentNotificationsCard autoLoad refreshKey={refreshKey} />
          </div>

          {sections.map((section) => (
            <AssignmentSection
              key={section.id}
              id={section.id}
              title={section.title}
              description={section.description}
              assignments={section.assignments}
              emptyMessage={section.emptyMessage}
              busy={Boolean(processingAssignmentId)}
              onAccept={setAcceptTarget}
              onDecline={setDeclineTarget}
              onViewDetails={openAssignmentDetails}
            />
          ))}

          <Modal
            open={Boolean(acceptTarget)}
            title="Accept assignment"
            description={acceptTarget ? acceptTarget.request?.referenceNumber : undefined}
            onClose={() => setAcceptTarget(null)}
          >
            <p className="text-sm text-[#4f6272]">
              Accept this assignment to record progress and submit a resolution.
            </p>
            <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="secondary" onClick={() => setAcceptTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                loading={Boolean(processingAssignmentId)}
                onClick={() => void handleAccept()}
              >
                Accept assignment
              </Button>
            </div>
          </Modal>

          <Modal
            open={Boolean(declineTarget)}
            title="Decline assignment"
            description={declineTarget ? declineTarget.request?.referenceNumber : undefined}
            onClose={() => setDeclineTarget(null)}
          >
            <form onSubmit={(event) => void handleDecline(event)} noValidate>
              <p className="text-sm text-[#4f6272]">
                Explain why you cannot take this assignment. The request returns to the coordinator.
              </p>
              <label htmlFor="decline-reason" className="mt-3 mb-1.5 block text-xs font-semibold text-[#0f233a]">
                Reason *
              </label>
              <textarea
                id="decline-reason"
                rows={3}
                maxLength={2000}
                value={declineReason}
                onChange={(event) => {
                  setDeclineReason(event.target.value);
                  setDeclineError('');
                }}
                className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"
              />
              {declineError && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {declineError}
                </p>
              )}
              <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={() => setDeclineTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger" loading={Boolean(processingAssignmentId)}>
                  Decline assignment
                </Button>
              </div>
            </form>
          </Modal>

          <Modal
            open={Boolean(selectedAssignment)}
            title={
              selectedAssignment
                ? `${selectedAssignment.request?.referenceNumber} - ${selectedAssignment.request?.title}`
                : "Assignment details"
            }
            description="Assignment information, work progress, clarification and resolution"
            onClose={closeAssignmentDetails}
            size="lg"
          >
            {selectedAssignment && (
              <div className="space-y-6">
                <dl className="grid gap-3 rounded-xl bg-[#f7faf8] p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs uppercase text-[#6d7f8e]">Category</dt>
                    <dd className="font-medium">{selectedAssignment.request?.category?.name ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-[#6d7f8e]">Location</dt>
                    <dd className="font-medium">{selectedAssignment.request?.locationText ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-[#6d7f8e]">Priority</dt>
                    <dd><StatusBadge value={selectedAssignment.request?.priority} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-[#6d7f8e]">Request status</dt>
                    <dd><StatusBadge value={selectedAssignment.request?.status} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-[#6d7f8e]">Service team</dt>
                    <dd className="font-medium">{selectedAssignment.serviceTeam?.name ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-[#6d7f8e]">Assigned</dt>
                    <dd className="font-medium">{formatDateTime(selectedAssignment.assignedAt)}</dd>
                  </div>
                </dl>

                <div>
                  <h4 className="text-sm font-bold text-[#0f233a]">Description</h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#4f6272]">
                    {selectedAssignment.request?.description}
                  </p>
                </div>

                {!selectedAssignment.acceptedAt ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Accept the assignment to record work progress, request clarification or submit a resolution.
                  </p>
                ) : (
                  <>
                    <form
                      onSubmit={(event) => void submitWorkUpdate(event)}
                      className="space-y-3 border-t border-slate-100 pt-4"
                      noValidate
                    >
                      <h4 className="text-sm font-bold text-[#0f233a]">Record work progress</h4>
                      {workError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{workError}</p>}
                      {workSuccess && <p role="status" className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">{workSuccess}</p>}
                      <label htmlFor="tech-work-note" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                        Work note *
                      </label>
                      <textarea
                        id="tech-work-note"
                        rows={3}
                        maxLength={4000}
                        value={workNote}
                        onChange={(event) => setWorkNote(event.target.value)}
                        className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor="tech-work-progress" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                            Progress status
                          </label>
                          <select
                            id="tech-work-progress"
                            value={workProgress}
                            onChange={(event) => setWorkProgress(event.target.value)}
                            className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b]"
                          >
                            <option value="">No status change</option>
                            <option value="IN_PROGRESS">In progress</option>
                            <option value="ESCALATED">Escalated</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="tech-work-time" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                            Time spent (minutes)
                          </label>
                          <input
                            id="tech-work-time"
                            type="number"
                            min={1}
                            max={1440}
                            value={workTime}
                            onChange={(event) => setWorkTime(event.target.value)}
                            className="h-10 w-full rounded-xl border border-[#d6e0e6] px-3 text-sm outline-none focus:border-[#0b533b]"
                          />
                        </div>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium text-[#0f233a]">
                        <input
                          type="checkbox"
                          checked={workInternal}
                          onChange={(event) => setWorkInternal(event.target.checked)}
                          className="accent-[#0b533b]"
                        />
                        Internal note (not shown to the requester)
                      </label>
                      <div className="flex justify-end">
                        <Button type="submit" loading={workSubmitting}>
                          Submit work update
                        </Button>
                      </div>
                      {workLoading ? (
                        <p className="text-xs text-[#5d7080]">Loading work history...</p>
                      ) : workUpdates.length > 0 ? (
                        <ul className="space-y-1.5 text-xs text-[#4f6272]">
                          {workUpdates.slice(0, 5).map((update) => (
                            <li key={update.id} className="rounded-lg bg-[#f4f8f6] px-2.5 py-1.5">
                              <span className="text-[#5d7080]">{formatDateTime(update.createdAt)}</span> - {update.note}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </form>

                    <form
                      onSubmit={(event) => void submitClarification(event)}
                      className="space-y-3 border-t border-slate-100 pt-4"
                      noValidate
                    >
                      <h4 className="text-sm font-bold text-[#0f233a]">Request clarification</h4>
                      {clarificationError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{clarificationError}</p>}
                      <label htmlFor="tech-clarification" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                        Question *
                      </label>
                      <textarea
                        id="tech-clarification"
                        rows={2}
                        maxLength={2000}
                        value={clarificationQuestion}
                        onChange={(event) => setClarificationQuestion(event.target.value)}
                        className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"
                      />
                      <div className="flex justify-end">
                        <Button type="submit" variant="secondary" loading={clarificationSubmitting}>
                          Request clarification
                        </Button>
                      </div>
                      {clarifications.length > 0 && (
                        <ul className="space-y-1.5 text-xs text-[#4f6272]">
                          {clarifications.map((item) => (
                            <li key={item.id} className="rounded-lg bg-[#f4f8f6] px-2.5 py-1.5">
                              <span className="font-semibold">{formatEnumLabel(item.status)}</span> - {item.question}
                            </li>
                          ))}
                        </ul>
                      )}
                    </form>

                    <form
                      onSubmit={(event) => void submitResolution(event)}
                      className="space-y-3 border-t border-slate-100 pt-4"
                      noValidate
                    >
                      <h4 className="text-sm font-bold text-[#0f233a]">Submit resolution</h4>
                      {resolutionError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{resolutionError}</p>}
                      {resolutionSuccess && <p role="status" className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">{resolutionSuccess}</p>}
                      <div>
                        <label htmlFor="tech-resolution-problem" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                          Problem identified *
                        </label>
                        <textarea id="tech-resolution-problem" rows={2} value={resolutionProblem} onChange={(event) => setResolutionProblem(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                      </div>
                      <div>
                        <label htmlFor="tech-resolution-work" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                          Work completed *
                        </label>
                        <textarea id="tech-resolution-work" rows={2} value={resolutionWork} onChange={(event) => setResolutionWork(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                      </div>
                      <div>
                        <label htmlFor="tech-resolution-outcome" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                          Outcome *
                        </label>
                        <textarea id="tech-resolution-outcome" rows={2} value={resolutionOutcome} onChange={(event) => setResolutionOutcome(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                      </div>
                      <div>
                        <label htmlFor="tech-resolution-notes" className="mb-1 block text-xs font-semibold text-[#0f233a]">
                          Notes
                        </label>
                        <textarea id="tech-resolution-notes" rows={2} value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]" />
                      </div>
                      <div className="flex justify-end">
                        <Button type="submit" loading={resolutionSubmitting}>
                          Submit resolution
                        </Button>
                      </div>
                      {resolutions.length > 0 && (
                        <ul className="space-y-1.5 text-xs text-[#4f6272]">
                          {resolutions.map((item) => (
                            <li key={item.id} className="rounded-lg bg-[#f4f8f6] px-2.5 py-1.5">
                              <span className="font-semibold">{formatEnumLabel(item.status)}</span> - {item.outcome}
                            </li>
                          ))}
                        </ul>
                      )}
                    </form>
                  </>
                )}
              </div>
            )}
          </Modal>
        </div>
      </main>
    </RoleWorkspaceLayout>
  );
}