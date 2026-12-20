import { useEffect, useRef, useState } from 'react';
import { ClipboardList, Loader2, RefreshCw } from 'lucide-react';
import { EmptyState, ErrorAlert, StatusBadge } from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
import { assignmentApi } from '@/services/assignmentApi';
import { getApiErrorMessage } from '@/services/api';

export function AssignmentHistory({ requestId }) {
  const [assignments, setAssignments] = useState([]);
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const historyRequest = useRef({ requestId: null, promise: null });

  const requestKey = requestId ? `${requestId}:${retryCount}` : null;
  const loading = Boolean(requestKey) && loadedKey !== requestKey;

  useEffect(() => {
    if (!requestId) return undefined;

    let current = true;
    const key = `${requestId}:${retryCount}`;

    if (
      historyRequest.current.requestId !== requestId ||
      !historyRequest.current.promise
    ) {
      historyRequest.current = {
        requestId,
        promise: assignmentApi.listAssignmentHistory(requestId),
      };
    }

    historyRequest.current.promise
      .then((items) => {
        if (current) {
          setAssignments(items);
          setError('');
        }
      })
      .catch((requestError) => {
        if (current) {
          setError(getApiErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (current) {
          setLoadedKey(key);
        }
      });

    return () => {
      current = false;
    };
  }, [requestId, retryCount]);

  const retry = () => {
    historyRequest.current = { requestId: null, promise: null };
    setError('');
    setRetryCount((count) => count + 1);
  };

  const visibleAssignments = requestId ? assignments : [];

  return (
    <section
      aria-labelledby="assignment-history-title"
      className="space-y-3 border-t border-[#eaf1ed] pt-5"
    >
      <div>
        <h3 id="assignment-history-title" className="text-base font-bold text-[#0f233a]">
          Assignment history
        </h3>
        <p className="mt-1 text-xs text-[#5d7080]">
          Current and previous assignments, oldest first.
        </p>
      </div>

      {loading && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#e0ebe5] bg-[#f8fbf9] px-4 py-3 text-sm text-[#4f6272]"
        >
          <Loader2
            className="h-4 w-4 animate-spin text-[#0b533b] motion-reduce:animate-none"
            aria-hidden="true"
          />
          Loading assignment history...
        </div>
      )}

      {error && (
        <div className="space-y-3">
          <ErrorAlert message={error} />
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-2 rounded-lg border border-[#d6e0e6] px-3 py-2 text-sm font-semibold text-[#0f233a] transition-colors hover:bg-slate-50 motion-reduce:transition-none"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry history
          </button>
        </div>
      )}

      {!loading && !error && visibleAssignments.length === 0 && (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No assignment history"
          description="No assignments have been recorded for this request yet."
        />
      )}

      {!loading && !error && visibleAssignments.length > 0 && (
        <ol className="space-y-3">
          {visibleAssignments.map((assignment) => {
            const isActive = assignment.status === 'ACTIVE';
            const reasonLabel =
              assignment.status === 'CANCELLED'
                ? 'Decline reason'
                : assignment.reason
                  ? 'Reassignment reason'
                  : 'Reason';

            return (
              <li
                key={assignment.id}
                className={`rounded-xl border bg-white p-4 ${
                  isActive
                    ? 'border-[#b7dac9] border-l-4 border-l-[#064E3B]'
                    : 'border-[#e5eeea]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    value={assignment.status}
                    label={formatEnumLabel(assignment.status)}
                  />
                  <span className="text-xs font-medium text-[#5d7080]">
                    {isActive ? 'Current assignment' : 'Historical assignment'}
                  </span>
                </div>

                <dl className="mt-3 grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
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
                      Assigned technician
                    </dt>
                    <dd className="mt-1 font-medium text-[#0f233a]">
                      {assignment.assignedToUser?.fullName || 'Technician unavailable'}
                    </dd>
                  </div>
                  {assignment.assignedByUser?.fullName && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                        Assigned by
                      </dt>
                      <dd className="mt-1 font-medium text-[#0f233a]">
                        {assignment.assignedByUser.fullName}
                      </dd>
                    </div>
                  )}
                  {assignment.assignedAt && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                        Assigned on
                      </dt>
                      <dd className="mt-1 font-medium text-[#0f233a]">
                        {formatDateTime(assignment.assignedAt)}
                      </dd>
                    </div>
                  )}
                  {assignment.acceptedAt && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                        Accepted on
                      </dt>
                      <dd className="mt-1 font-medium text-[#0f233a]">
                        {formatDateTime(assignment.acceptedAt)}
                      </dd>
                    </div>
                  )}
                  {assignment.unassignedAt && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                        Unassigned on
                      </dt>
                      <dd className="mt-1 font-medium text-[#0f233a]">
                        {formatDateTime(assignment.unassignedAt)}
                      </dd>
                    </div>
                  )}
                </dl>

                {assignment.assignmentNote && (
                  <div className="mt-3 rounded-lg bg-[#f8fbf9] p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                      Assignment note
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-[#3e5263]">
                      {assignment.assignmentNote}
                    </p>
                  </div>
                )}
                {assignment.reason && (
                  <div className="mt-3 rounded-lg bg-[#f8fbf9] p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">
                      {reasonLabel}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-[#3e5263]">
                      {assignment.reason}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
