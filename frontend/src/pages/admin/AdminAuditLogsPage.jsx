import { useEffect, useState } from 'react';
import { Eye, ScrollText, Search } from 'lucide-react';
import { adminApi } from '@/services/adminApi';
import { getApiErrorMessage } from '@/services/api';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PaginationControls,
} from '@/components/admin/AdminUi';
import { formatDateTime, formatEnumLabel } from '@/components/admin/adminFormatters';

const ENTITY_TYPES = [
  'User',
  'ServiceCategory',
  'ServiceTeam',
  'ServiceNotice',
  'PasswordResetCode',
  'ServiceRequest',
];

export function AdminAuditLogsPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);

  const hasFilters = Boolean(search.trim() || entityType || from || to);

  const clearFilters = () => {
    setLoading(true);
    setError('');
    setSearch('');
    setEntityType('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  useEffect(() => {
    let current = true;
    adminApi
      .listAuditLogs({
        page,
        pageSize: 20,
        q: search.trim() || undefined,
        entityType: entityType || undefined,
        from: from || undefined,
        to: to || undefined,
      })
      .then((data) => {
        if (current) {
          setError('');
          setItems(data.items);
          setPagination(data.pagination);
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
  }, [page, search, entityType, from, to]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Immutable security and administrative activity trail recorded in PostgreSQL."
      />

      {error && <ErrorAlert message={error} />}

      {/* Filters */}
      <section className="rounded-2xl border border-[#e0ebe5] bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_160px_160px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setError('');
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search description, actor, or target user…"
              aria-label="Search audit logs"
              className="h-10 w-full rounded-xl border border-[#d6e0e6] bg-[#fafcfb] pl-10 pr-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] focus:bg-white motion-reduce:transition-none"
            />
          </div>

          <select
            value={entityType}
            onChange={(e) => {
              setLoading(true);
              setError('');
              setEntityType(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by entity type"
            className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] focus:bg-white motion-reduce:transition-none"
          >
            <option value="">All entities</option>
            {ENTITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={from}
            onChange={(e) => {
              setLoading(true);
              setError('');
              setFrom(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
            className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] focus:bg-white motion-reduce:transition-none"
          />

          <input
            type="date"
            value={to}
            onChange={(e) => {
              setLoading(true);
              setError('');
              setTo(e.target.value);
              setPage(1);
            }}
            aria-label="To date"
            className="h-10 rounded-xl border border-[#d6e0e6] bg-[#fafcfb] px-3 text-sm outline-none transition-colors duration-150 focus:border-[#0b533b] focus:bg-white motion-reduce:transition-none"
          />
        </div>
      </section>

      {loading && items.length === 0 ? (
        <LoadingState label="Loading audit trail…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-6 w-6" />}
          title="No audit events matched"
          description="Try clearing your filters or date range."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl border border-[#dce8e1] bg-white px-4 py-2 text-sm font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#e0ebe5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-[#e5eeea] bg-[#f8fbf9] text-xs font-bold uppercase tracking-wider text-[#4f6272]">
                <tr>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-5 py-3.5">Action</th>
                  <th className="px-5 py-3.5">Actor</th>
                  <th className="px-5 py-3.5">Target / Entity</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ed]">
                {items.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors duration-150 hover:bg-[#f9fcfa] motion-reduce:transition-none"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs tabular-nums text-[#5d7080]">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="whitespace-nowrap rounded-md bg-[#eef6f1] px-2 py-0.5 text-[11px] font-bold text-[#0b533b]">
                        {formatEnumLabel(log.action)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      {log.actorUser ? (
                        <>
                          <p className="font-semibold text-[#0f233a]">{log.actorUser.fullName}</p>
                          <p className="text-[#5d7080]">{log.actorUser.email}</p>
                        </>
                      ) : (
                        <span className="text-[#5d7080]">System / Anonymous</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#3e5263]">
                      <p className="font-semibold text-[#0f233a]">{log.entityType}</p>
                      {log.targetUser && <p className="text-[#5d7080]">{log.targetUser.email}</p>}
                    </td>
                    <td className="max-w-xs truncate px-5 py-3.5 text-xs text-[#3e5263]">
                      {log.description || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#dce8e1] px-2.5 py-1 text-xs font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Inspect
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
              setLoading(true);
              setError('');
              setPage(nextPage);
            }}
          />
        </section>
      )}

      <Modal
        open={Boolean(selected)}
        title="Audit Event Details"
        subtitle={selected ? formatDateTime(selected.createdAt) : undefined}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <dl className="grid gap-3 rounded-xl border border-[#e5eeea] bg-[#f8fbf9] p-4 sm:grid-cols-2">
              <div>
                <dt className="text-[#5d7080]">Action</dt>
                <dd className="font-bold text-[#0b533b]">{selected.action}</dd>
              </div>
              <div>
                <dt className="text-[#5d7080]">Entity</dt>
                <dd className="font-semibold text-[#0f233a]">
                  {selected.entityType} {selected.entityId ? `(${selected.entityId})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#5d7080]">Actor</dt>
                <dd className="text-[#0f233a]">
                  {selected.actorUser
                    ? `${selected.actorUser.fullName} (${selected.actorUser.email})`
                    : 'System / Anonymous'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5d7080]">IP Address</dt>
                <dd className="font-mono text-[#0f233a]">{selected.ipAddress || '—'}</dd>
              </div>
            </dl>

            {selected.description && (
              <div>
                <p className="font-bold text-[#0f233a]">Description</p>
                <p className="mt-1 text-sm text-[#3e5263]">{selected.description}</p>
              </div>
            )}

            {(selected.oldValues || selected.newValues) && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 font-bold text-[#0f233a]">Previous Values</p>
                  <pre className="max-h-48 overflow-auto rounded-xl bg-slate-900 p-3 text-[11px] text-slate-100">
                    {JSON.stringify(selected.oldValues, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 font-bold text-[#0f233a]">New Values</p>
                  <pre className="max-h-48 overflow-auto rounded-xl bg-slate-900 p-3 text-[11px] text-slate-100">
                    {JSON.stringify(selected.newValues, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}