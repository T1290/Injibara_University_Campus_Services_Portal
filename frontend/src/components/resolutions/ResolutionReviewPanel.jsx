import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { assignmentApi } from '@/services/assignmentApi';
import { getApiErrorMessage } from '@/services/api';
import { useAuth } from '@/contexts/useAuth';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';
import {
  buildClosurePayload,
  buildRejectionPayload,
  buildReopenPayload,
  canCloseRequest,
  canReopenRequest,
  canReviewResolution,
  canReviewResolutions,
  hasApprovedResolution,
} from '@/utils/resolutionActions';

const RESOLUTION_TONES = { SUBMITTED: 'amber', APPROVED: 'green', REJECTED: 'red' };

const FIELD_CLASS =
  'w-full rounded-xl border border-[#d6e0e6] bg-white text-sm text-[#0f233a] outline-none transition-colors focus:border-[#0b533b] focus:ring-2 focus:ring-[#0b533b]/15 motion-reduce:transition-none';

/**
 * Resolution review, closure and reopening for authorised reviewers.
 * The backend remains authoritative for every action and lifecycle state.
 */
export default function ResolutionReviewPanel({ requestId, requestStatus, onChanged, onBusyChange }) {
  const { user } = useAuth();
  const [resolutions, setResolutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [closureNote, setClosureNote] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [currentStatus, setCurrentStatus] = useState(requestStatus);

  useEffect(() => {
    setCurrentStatus(requestStatus);
  }, [requestStatus]);

  useEffect(() => {
    setRejectingId(null);
    setRejectReason('');
    setFormError('');
    setSuccess('');
  }, [requestId]);

  const load = useCallback(
    async (isCancelled = () => false) => {
      if (!requestId) {
        setResolutions([]);
        setLoading(false);
        return;
      }
      try {
        const items = await assignmentApi.listResolutions(requestId);
        if (isCancelled()) return;
        setResolutions(Array.isArray(items) ? items : []);
        setError('');
      } catch (err) {
        if (isCancelled()) return;
        setError(getApiErrorMessage(err));
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [requestId],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  const run = async (action, message) => {
    setBusy(true);
    onBusyChange?.(true);
    setError('');
    setSuccess('');
    setFormError('');
    try {
      await action();
      setSuccess(message);
      await load();
      onChanged?.();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  const approve = (resolutionId) =>
    run(() => assignmentApi.approveResolution(resolutionId), 'Resolution approved.');

  const reject = (resolutionId) => {
    let payload;
    try {
      payload = buildRejectionPayload(rejectReason);
    } catch (err) {
      setFormError(err.message);
      return;
    }
    void run(async () => {
      await assignmentApi.rejectResolution(resolutionId, payload.reason);
      setRejectingId(null);
      setRejectReason('');
    }, 'Resolution rejected and returned to active work.');
  };

  const close = () => {
    if (!window.confirm('Close this request? This completes its service lifecycle.')) return;
    void run(
      () =>
        assignmentApi
          .closeRequest(requestId, buildClosurePayload(closureNote))
          .then((updated) => setCurrentStatus(updated.status)),
      'Request closed.',
    );
  };

  const reopen = () => {
    let payload;
    try {
      payload = buildReopenPayload(reopenReason);
    } catch (err) {
      setFormError(err.message);
      return;
    }
    if (!window.confirm('Reopen this request and return it to operational handling?')) return;
    void run(async () => {
      const updated = await assignmentApi.reopenRequest(requestId, payload.reason);
      setCurrentStatus(updated.status);
      setReopenReason('');
    }, 'Request reopened.');
  };

  if (loading) return <LoadingState label="Loading resolutions..." />;

  return (
    <section className="space-y-3 rounded-xl border border-[#e5eeea] p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">
        Resolution review
      </h3>
      {error && <Alert type="error">{error}</Alert>}
      {success && <Alert type="success">{success}</Alert>}
      {formError && <Alert type="error">{formError}</Alert>}

      {resolutions.length === 0 ? (
        <EmptyState
          title="No resolutions submitted"
          description="The technician has not submitted a resolution for this request yet."
        />
      ) : (
        <ol className="space-y-2">
          {resolutions.map((entry) => (
            <li key={entry.id} className="rounded-xl bg-[#f8fbf9] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={RESOLUTION_TONES[entry.status] ?? 'slate'}>
                  {formatEnumLabel(entry.status)}
                </Badge>
                <span className="text-xs text-[#5d7080]">{formatDateTime(entry.submittedAt)}</span>
                {entry.submittedBy?.fullName && (
                  <span className="text-xs text-[#5d7080]">- {entry.submittedBy.fullName}</span>
                )}
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[#0f233a]">{entry.outcome}</p>
              <p className="mt-1 text-xs text-[#5d7080]">Problem: {entry.problemIdentified}</p>
              <p className="mt-1 text-xs text-[#5d7080]">Work: {entry.workCompleted}</p>
              {entry.notes && <p className="mt-1 text-xs text-[#5d7080]">Notes: {entry.notes}</p>}
              {entry.reviewedAt && (
                <p className="mt-1 text-xs text-[#5d7080]">
                  Reviewed {formatDateTime(entry.reviewedAt)}
                  {entry.reviewedBy?.fullName ? ` by ${entry.reviewedBy.fullName}` : ''}
                </p>
              )}
              {entry.reviewReason && (
                <p className="mt-1 text-xs text-red-700">Review reason: {entry.reviewReason}</p>
              )}

              {canReviewResolutions(user) && canReviewResolution(entry) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={() => void approve(entry.id)} disabled={busy}>
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRejectingId(rejectingId === entry.id ? null : entry.id)}
                    disabled={busy}
                  >
                    Reject
                  </Button>
                </div>
              )}

              {rejectingId === entry.id && (
                <div className="mt-2 space-y-2">
                  <label
                    htmlFor={`resolution-reject-${entry.id}`}
                    className="block text-xs font-semibold text-[#0f233a]"
                  >
                    Rejection reason *
                  </label>
                  <textarea
                    id={`resolution-reject-${entry.id}`}
                    rows={2}
                    maxLength={2000}
                    value={rejectReason}
                    onChange={(event) => setRejectReason(event.target.value)}
                    className={`${FIELD_CLASS} p-2.5`}
                  />
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => void reject(entry.id)}
                    disabled={busy}
                  >
                    Confirm rejection
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      {canCloseRequest(currentStatus, hasApprovedResolution(resolutions)) && (
        <div className="space-y-2 border-t border-[#eaf1ed] pt-3">
          <label
            htmlFor="resolution-closure-note"
            className="block text-xs font-semibold text-[#0f233a]"
          >
            Closure note (optional)
          </label>
          <input
            id="resolution-closure-note"
            value={closureNote}
            maxLength={2000}
            onChange={(event) => setClosureNote(event.target.value)}
            className={`${FIELD_CLASS} h-10 px-3`}
          />
          <Button size="sm" icon={ShieldCheck} onClick={() => void close()} disabled={busy}>
            Close request
          </Button>
        </div>
      )}

      {canReopenRequest(currentStatus) && (
        <div className="space-y-2 border-t border-[#eaf1ed] pt-3">
          <label
            htmlFor="resolution-reopen-reason"
            className="block text-xs font-semibold text-[#0f233a]"
          >
            Reopening reason *
          </label>
          <textarea
            id="resolution-reopen-reason"
            rows={2}
            maxLength={2000}
            value={reopenReason}
            onChange={(event) => setReopenReason(event.target.value)}
            className={`${FIELD_CLASS} p-2.5`}
          />
          <Button size="sm" variant="secondary" onClick={() => void reopen()} disabled={busy}>
            Reopen request
          </Button>
        </div>
      )}
    </section>
  );
}
