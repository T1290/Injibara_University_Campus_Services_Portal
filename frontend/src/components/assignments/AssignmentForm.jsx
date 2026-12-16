import { useEffect, useRef, useState } from 'react';
import { assignmentApi } from '@/services/assignmentApi';
import { getApiErrorMessage } from '@/services/api';
import { EmptyState, ErrorAlert } from '@/components/admin/AdminUi';

export function AssignmentForm({
    request,
    onAssigned,
    onCancel,
    mode = 'initial',
    previousAssignment = null,
}) {
    const isReassignment = mode === 'reassign';
    const [teams, setTeams] = useState([]);
    const [teamsLoading, setTeamsLoading] = useState(true);
    const [teamsError, setTeamsError] = useState('');
    const [selectedTeamId, setSelectedTeamId] = useState('');
    const [technicians, setTechnicians] = useState([]);
    const [techniciansLoading, setTechniciansLoading] = useState(false);
    const [techniciansError, setTechniciansError] = useState('');
    const [selectedTechnicianId, setSelectedTechnicianId] = useState('');
    const [assignmentNote, setAssignmentNote] = useState('');
    const [reassignmentReason, setReassignmentReason] = useState('');
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [validationError, setValidationError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);

    useEffect(() => {
        let current = true;
        assignmentApi.listTeams()
            .then((items) => {
                if (current) {
                    setTeams(items);
                    setTeamsError('');
                }
            })
            .catch((error) => {
                if (current)
                    setTeamsError(getApiErrorMessage(error));
            })
            .finally(() => {
                if (current)
                    setTeamsLoading(false);
            });
        return () => {
            current = false;
        };
    }, []);

    useEffect(() => {
        if (!selectedTeamId)
            return undefined;

        let current = true;
        assignmentApi.listTeamTechnicians(selectedTeamId)
            .then((items) => {
                if (current)
                    setTechnicians(items);
            })
            .catch((error) => {
                if (current)
                    setTechniciansError(getApiErrorMessage(error));
            })
            .finally(() => {
                if (current)
                    setTechniciansLoading(false);
            });
        return () => {
            current = false;
        };
    }, [selectedTeamId]);

    const handleTeamChange = (event) => {
        const teamId = event.target.value;
        setSelectedTeamId(teamId);
        setSelectedTechnicianId('');
        setTechnicians([]);
        setTechniciansLoading(Boolean(teamId));
        setTechniciansError('');
        setValidationError('');
        setSubmitError('');
        setShowConfirmation(false);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submittingRef.current)
            return;

        const selectedTeam = teams.find((team) => team.id === selectedTeamId);
        const selectedTechnician = technicians.find(
            (technician) => technician.id === selectedTechnicianId,
        );
        const trimmedNote = assignmentNote.trim();
        const trimmedReason = reassignmentReason.trim();

        if (!selectedTeam) {
            setValidationError('Select an active service team.');
            return;
        }
        if (!selectedTechnician) {
            setValidationError('Select an eligible technician for this team.');
            return;
        }
        if (trimmedNote.length > 2000) {
            setValidationError('The assignment note cannot exceed 2000 characters.');
            return;
        }
        if (isReassignment && trimmedReason.length < 5) {
            setValidationError('The reassignment reason must contain at least 5 characters.');
            return;
        }
        if (isReassignment && trimmedReason.length > 2000) {
            setValidationError('The reassignment reason cannot exceed 2000 characters.');
            return;
        }
        if (isReassignment && !showConfirmation) {
            setValidationError('');
            setSubmitError('');
            setShowConfirmation(true);
            return;
        }

        const payload = {
            serviceTeamId: selectedTeam.id,
            assignedToUserId: selectedTechnician.id,
        };
        if (isReassignment)
            payload.reason = trimmedReason;
        if (trimmedNote)
            payload.assignmentNote = trimmedNote;

        submittingRef.current = true;
        setSubmitting(true);
        setValidationError('');
        setSubmitError('');
        try {
            const assignment = isReassignment
                ? await assignmentApi.reassignRequest(request.id, payload)
                : await assignmentApi.assignRequest(request.id, payload);
            onAssigned(assignment);
        }
        catch (error) {
            setSubmitError(getApiErrorMessage(error));
        }
        finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const canSubmit = Boolean(
        selectedTeamId &&
        selectedTechnicianId &&
        technicians.some((technician) => technician.id === selectedTechnicianId) &&
        !teamsLoading &&
        !techniciansLoading &&
        !submitting,
    );
    const selectedTeam = teams.find((team) => team.id === selectedTeamId);
    const selectedTechnician = technicians.find(
        (technician) => technician.id === selectedTechnicianId,
    );

    return (
        <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)}>
            <div className="rounded-xl border border-[#e0ebe5] bg-[#f8fbf9] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5d7080]">
                    Request
                </p>
                <p className="mt-1 font-semibold text-[#0f233a]">
                    <span className="font-mono text-xs text-[#0b533b]">{request.referenceNumber}</span>
                    <span className="mx-2 text-[#9aabb5]">/</span>
                    {request.title}
                </p>
            </div>

            {teamsError && <ErrorAlert message={teamsError} />}
            {techniciansError && <ErrorAlert message={techniciansError} />}
            {submitError && <ErrorAlert message={submitError} />}
            {validationError && <ErrorAlert message={validationError} />}

            {showConfirmation ? (
                <section aria-label="Reassignment confirmation" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <h3 className="font-bold text-[#0f233a]">Confirm reassignment</h3>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Previous technician</dt>
                            <dd className="mt-1 font-medium text-[#0f233a]">
                                {previousAssignment?.assignedToUser?.fullName || 'No previous technician'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">New service team</dt>
                            <dd className="mt-1 font-medium text-[#0f233a]">{selectedTeam?.name || 'Not selected'}</dd>
                        </div>
                        <div>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">New technician</dt>
                            <dd className="mt-1 font-medium text-[#0f233a]">{selectedTechnician?.fullName || 'Not selected'}</dd>
                        </div>
                        <div className="sm:col-span-2">
                            <dt className="text-xs font-semibold uppercase tracking-wide text-[#6d7f8e]">Reassignment reason</dt>
                            <dd className="mt-1 whitespace-pre-wrap font-medium text-[#0f233a]">{reassignmentReason.trim()}</dd>
                        </div>
                    </dl>
                </section>
            ) : (
                <>
            <div>
                <label htmlFor="assignment-team" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                    Service team
                </label>
                <select
                    id="assignment-team"
                    required
                    value={selectedTeamId}
                    onChange={handleTeamChange}
                    disabled={teamsLoading || submitting || teams.length === 0}
                    className="h-11 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                >
                    <option value="">Choose a service team</option>
                    {teams.map((team) => (
                        <option key={team.id} value={team.id}>
                            {team.name}{team.category?.name ? ` - ${team.category.name}` : ''}
                        </option>
                    ))}
                </select>
                {teamsLoading && <p role="status" className="mt-2 text-xs text-[#5d7080]">Loading active service teams...</p>}
                {!teamsLoading && !teamsError && teams.length === 0 && (
                    <p role="status" className="mt-2 text-xs text-[#5d7080]">No active service teams are available.</p>
                )}
            </div>

            <div>
                <label htmlFor="assignment-technician" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                    Technician
                </label>
                <select
                    id="assignment-technician"
                    required
                    value={selectedTechnicianId}
                    onChange={(event) => {
                        setSelectedTechnicianId(event.target.value);
                        setValidationError('');
                        setSubmitError('');
                    }}
                    disabled={!selectedTeamId || techniciansLoading || submitting || technicians.length === 0}
                    className="h-11 w-full rounded-xl border border-[#d6e0e6] bg-white px-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                >
                    <option value="">
                        {selectedTeamId ? 'Choose an eligible technician' : 'Select a service team first'}
                    </option>
                    {technicians.map((technician) => (
                        <option key={technician.id} value={technician.id}>
                            {technician.fullName}
                        </option>
                    ))}
                </select>
                {techniciansLoading && <p role="status" className="mt-2 text-xs text-[#5d7080]">Loading eligible technicians...</p>}
                {selectedTeamId && !techniciansLoading && !techniciansError && technicians.length === 0 && (
                    <p role="status" className="mt-2 text-xs text-[#5d7080]">
                        No eligible technicians are currently available for this team.
                    </p>
                )}
            </div>

            {isReassignment && (
                <div>
                    <label htmlFor="reassignment-reason" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                        Reassignment reason
                    </label>
                    <textarea
                        id="reassignment-reason"
                        rows={3}
                        maxLength={2000}
                        value={reassignmentReason}
                        onChange={(event) => {
                            setReassignmentReason(event.target.value);
                            setValidationError('');
                            setShowConfirmation(false);
                        }}
                        disabled={submitting}
                        placeholder="Explain why this request needs a new assignment."
                        className="w-full rounded-xl border border-[#d6e0e6] bg-white p-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                    />
                    <p className="mt-1 text-xs text-[#6d7f8e]">
                        Enter at least 5 characters, up to 2000. {reassignmentReason.length}/2000
                    </p>
                </div>
            )}

            <div>
                <label htmlFor="assignment-note" className="mb-1.5 block text-sm font-semibold text-[#0f233a]">
                    Assignment note <span className="font-normal text-[#6d7f8e]">(optional)</span>
                </label>
                <textarea
                    id="assignment-note"
                    rows={3}
                    maxLength={2000}
                    value={assignmentNote}
                    onChange={(event) => setAssignmentNote(event.target.value)}
                    disabled={submitting}
                    placeholder="Add relevant instructions for the assigned technician."
                    className="w-full rounded-xl border border-[#d6e0e6] bg-white p-3 text-sm outline-none focus:border-[#0b533b] disabled:bg-slate-50"
                />
                <p className="mt-1 text-right text-xs text-[#6d7f8e]">{assignmentNote.length}/2000</p>
            </div>
                </>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-[#eaf1ed] pt-4 sm:flex-row sm:justify-end">
                <button
                    type="button"
                    onClick={() => {
                        if (showConfirmation) {
                            setShowConfirmation(false);
                            return;
                        }
                        onCancel();
                    }}
                    disabled={submitting}
                    className="rounded-xl border border-[#d6e0e6] px-4 py-2.5 text-sm font-semibold text-[#0f233a] hover:bg-slate-50 disabled:opacity-60"
                >
                    {showConfirmation ? 'Back to edit' : 'Cancel'}
                </button>
                <button
                    type="submit"
                    disabled={!canSubmit}
                    className="rounded-xl bg-[#0b533b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#08422f] disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {submitting
                        ? (isReassignment ? 'Reassigning...' : 'Assigning...')
                        : isReassignment
                            ? (showConfirmation ? 'Confirm reassignment' : 'Review reassignment')
                            : 'Assign request'}
                </button>
            </div>
        </form>
    );
}
