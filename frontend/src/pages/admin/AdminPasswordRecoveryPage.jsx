import { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Search } from 'lucide-react';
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
  SuccessBanner,
} from '@/components/admin/AdminUi';
import { formatDateTime } from '@/components/admin/adminFormatters';

const STATUSES = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED'];
const PAGE_SIZE = 15;

const NEXT_ACTIONS = {
  PENDING: [
    ['UNDER_REVIEW', 'Start review'],
    ['REJECTED', 'Reject'],
    ['COMPLETED', 'Complete'],
  ],
  UNDER_REVIEW: [
    ['APPROVED', 'Approve'],
    ['REJECTED', 'Reject'],
    ['COMPLETED', 'Complete'],
  ],
  APPROVED: [
    ['COMPLETED', 'Complete'],
    ['REJECTED', 'Reject'],
  ],
  REJECTED: [],
  COMPLETED: [],
};

export function AdminPasswordRecoveryPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listRecoveryRequests({
        page,
        pageSize: PAGE_SIZE,
        q: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      setItems(data.items);
      setPagination(data.pagination);
    } catch (reason) {
      setError(getApiErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    let current = true;

    adminApi
      .listRecoveryRequests({
        page,
        pageSize: PAGE_SIZE,
        q: search.trim() || undefined,
        status: statusFilter || undefined,
      })
      .then((data) => {
        if (!current) return;
        setItems(data.items);
        setPagination(data.pagination);
      })
      .catch((reason) => {
        if (!current) return;
        setError(getApiErrorMessage(reason));
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [page, search, statusFilter]);

  const openRequest = async (id) => {
    setDetailLoading(true);
    setDetailError('');
    setNote('');
    try {
      setSelected(await adminApi.getRecoveryRequest(id));
    } catch (reason) {
      setDetailError(getApiErrorMessage(reason));
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (status) => {
    if (!selected) return;
    setUpdating(true);
    setDetailError('');
    try {
      const updated = await adminApi.updateRecoveryRequest(selected.id, {
        status,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setSelected(updated);
      setNote('');
      setBanner(`Request marked ${status.replace('_', ' ').toLowerCase()}.`);
      await load();
    } catch (reason) {
      setDetailError(getApiErrorMessage(reason));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Password Recovery Requests"
        description="Messages submitted through Forgot Password, routed from the notification system."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#d6e0e6] bg-white px-3.5 py-2 text-xs font-bold text-[#0f233a] hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner('')} />}
      {error && <ErrorAlert message={error} />}

      <section className="rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-[1.6fr_1fr]">
          <label className="relative block">
            <span className="sr-only">Search recovery requests</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setLoading(true);
                setError('');
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search sender, University ID or message…"
              className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-10 pr-3 text-sm outline-none focus:border-[#0b533b] focus:bg-white"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(event) => {
              setLoading(true);
              setError('');
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none focus:border-[#0b533b]"
          >
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading && items.length === 0 ? (
        <LoadingState label="Loading recovery requests…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-6 w-6" />}
          title="No recovery requests"
          description="Messages submitted from the Forgot Password page will appear here."
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="table-shell min-w-[840px]">
              <thead>
                <tr>
                  <th className="px-5 py-3.5">Sender</th>
                  <th className="px-5 py-3.5">University ID</th>
                  <th className="px-5 py-3.5">Message</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-semibold text-[#0f233a]">{item.requester?.fullName ?? 'Unknown requester'}</p>
                      <p className="text-[#5d7080]">{item.requester?.email ?? item.submittedIdentifier}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#0f233a]">
                      {item.requester?.universityId ?? 'University ID unavailable'}
                    </td>
                    <td className="max-w-[260px] px-5 py-3.5 text-xs text-[#4f6272]">
                      <p className="line-clamp-2">{item.message}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#5d7080] tabular-nums">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openRequest(item.id)}
                        className="rounded-lg border border-[#dce8e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f233a] hover:bg-slate-50"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[#eaf1ed] px-5 py-3">
            <PaginationControls
              pagination={pagination}
              onPageChange={(nextPage) => {
                setLoading(true);
                setError('');
                setPage(nextPage);
              }}
            />
          </div>
        </section>
      )}

      <Modal
        open={Boolean(selected) || detailLoading}
        title="Password recovery request"
        subtitle={selected ? `Submitted ${formatDateTime(selected.createdAt)}` : undefined}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {detailLoading && !selected ? (
          <LoadingState label="Loading request…" />
        ) : selected ? (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#5d7080]">Sender</p>
                <p className="font-semibold text-[#0f233a]">{selected.requester?.fullName ?? 'Unknown'}</p>
                <p className="text-xs text-[#5d7080]">{selected.requester?.email ?? selected.submittedIdentifier}</p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Official University ID</p>
                <p className="font-mono text-xs font-semibold text-[#0b533b]">
                  {selected.requester?.universityId ?? 'University ID unavailable'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Department</p>
                <p className="font-medium text-[#0f233a]">{selected.requester?.department || 'Not assigned'}</p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Account status</p>
                <p className="font-medium text-[#0f233a]">{selected.requester?.status ?? 'Unknown'}</p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Roles</p>
                <p className="font-medium text-[#0f233a]">
                  {(selected.requester?.roles ?? []).map((role) => role.role.name).join(', ') || 'No active role'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5d7080]">Current status</p>
                <StatusBadge value={selected.status} />
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#0f233a]">Complete message</h4>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-[#e5eeea] bg-white p-4 text-sm leading-6 text-[#3f5566]">
                {selected.message}
              </p>
            </div>

            {(selected.handledBy || selected.resolutionNote) && (
              <div className="rounded-xl border border-[#e5eeea] p-4 text-xs text-[#5d7080]">
                {selected.handledBy && <p>Handled by {selected.handledBy.fullName}</p>}
                {selected.resolutionNote && <p className="mt-1">Note: {selected.resolutionNote}</p>}
              </div>
            )}

            {NEXT_ACTIONS[selected.status].length > 0 && (
              <div className="space-y-3 border-t border-[#eaf1ed] pt-4">
                <label htmlFor="recovery-note" className="field-label block text-xs">
                  Note (optional)
                </label>
                <textarea
                  id="recovery-note"
                  rows={2}
                  maxLength={2000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  className="w-full rounded-xl border border-[#d6e0e6] p-3 text-sm outline-none focus:border-[#0b533b]"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  {NEXT_ACTIONS[selected.status].map(([status, label]) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => void updateStatus(status)}
                      disabled={updating}
                      className="btn-press rounded-xl bg-[#0b533b] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#08422f] disabled:opacity-60"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {detailError && <ErrorAlert message={detailError} />}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
