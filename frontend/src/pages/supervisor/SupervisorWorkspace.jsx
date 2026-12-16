import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ClipboardList, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { api, getApiErrorMessage } from '@/services/api';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import PageHeader from '@/components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import StatCard from '@/components/ui/StatCard';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { PriorityBadge, StatusBadge } from '@/components/ui/StatusBadge';
import Modal from '@/components/ui/Modal';
import ResolutionReviewPanel from '@/components/resolutions/ResolutionReviewPanel';
import ReportsOverview from '@/components/reports/ReportsOverview';
import ActiveNotices from '@/components/notices/ActiveNotices';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const ACTIVE_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION', 'ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'REOPENED'];

export function SupervisorWorkspace() {
  const [requests, setRequests] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [resolutionBusy, setResolutionBusy] = useState(false);

  const openRequest = (request) => {
    setResolutionBusy(false);
    setSelectedRequest(request);
  };

  const closeRequest = () => {
    setSelectedRequest(null);
    setResolutionBusy(false);
  };

  const load = useCallback(async () => {
    try {
      const first = await api.get('/requests', { params: { page: 1, pageSize: PAGE_SIZE } });
      const firstData = first.data.data ?? {};
      const items = [...(firstData.items ?? [])];
      const totalPages = Math.min(firstData.pagination?.totalPages ?? 1, MAX_PAGES);

      if (totalPages > 1) {
        const responses = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_value, index) =>
            api.get('/requests', { params: { page: index + 2, pageSize: PAGE_SIZE } }),
          ),
        );
        responses.forEach((response) => items.push(...(response.data.data?.items ?? [])));
      }

      setRequests(items);
      setTotal(firstData.pagination?.total ?? items.length);
      setError('');
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Async data fetch: state is updated only after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const summary = useMemo(() => {
    const active = requests.filter((item) => ACTIVE_STATUSES.includes(item.status)).length;
    const escalated = requests.filter((item) => item.status === 'ESCALATED' || item.isEscalated).length;
    const resolved = requests.filter((item) => ['RESOLVED', 'CLOSED'].includes(item.status)).length;
    const byCategory = requests.reduce((accumulator, item) => {
      const name = item.category?.name || 'Uncategorised';
      accumulator[name] = (accumulator[name] || 0) + 1;
      return accumulator;
    }, {});
    return { active, escalated, resolved, byCategory };
  }, [requests]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return requests;
    return requests.filter((item) =>
      [item.referenceNumber, item.title, item.requester?.fullName, item.category?.name, item.locationText, item.status]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [requests, search]);

  return (
    <RoleWorkspaceLayout
      eyebrow="Supervisor workspace"
      title="Service performance"
      subtitle="Supervisor oversight of campus service requests"
      navItems={[
        { href: '#overview', label: 'Overview' },
        { href: '#requests', label: 'Request queue' },
        { href: '#reports', label: 'Reports' },
        { href: '/notifications', label: 'Notifications' },
        { href: '/profile', label: 'Profile' },
        { href: '/profile#account-settings', label: 'Settings' },
      ]}
    >
      <main id="overview" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <PageHeader
          eyebrow="Supervisor workspace"
          title="Service request oversight"
          description="Monitor active work, escalated cases and resolution progress across campus service teams."
          actions={
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => { setLoading(true); void load(); }} disabled={loading}>
              Refresh
            </Button>
          }
        />

        {error ? (
          <Alert type="error" title="Could not load service requests" className="mt-5" onDismiss={() => setError('')}>
            {error}
          </Alert>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total requests" value={total} icon={ClipboardList} tone="green" hint="Visible to your oversight role" />
          <StatCard label="Active" value={summary.active} icon={Activity} tone="sky" hint="In an open workflow state" />
          <StatCard label="Escalated" value={summary.escalated} icon={ShieldAlert} tone="rose" hint="Require supervisor attention" />
          <StatCard label="Resolved / closed" value={summary.resolved} icon={ClipboardList} tone="gold" hint="Recorded outcomes" />
        </div>

        <ActiveNotices className="mt-5" />

        <div id="reports" className="scroll-mt-24">
          <ReportsOverview title="Oversight reports" description="Operational summaries visible to the supervisor role." />
        </div>

        <div id="requests" className="mt-5 scroll-mt-24 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Card className="overflow-hidden">
            <CardHeader
              title="Requests"
              description={`${filtered.length} shown of ${requests.length} loaded`}
              actions={
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search reference, title, category"
                    aria-label="Search requests"
                    className="h-9 w-full min-w-[220px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-inu-500 focus:outline-none focus:ring-2 focus:ring-inu-200"
                  />
                </div>
              }
            />
            {loading ? (
              <LoadingState label="Loading requests..." />
            ) : filtered.length === 0 ? (
              <EmptyState title="No requests found" description="No campus service requests match your current view." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-shell">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Request</th>
                      <th>Status</th>
                      <th>Priority</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(0, 100).map((item) => (
                      <tr key={item.id} onClick={() => openRequest(item)} className="cursor-pointer">
                        <td className="whitespace-nowrap font-mono text-[11px] font-semibold text-inu-700">{item.referenceNumber}</td>
                        <td>
                          <p className="max-w-[280px] truncate font-semibold text-slate-800">{item.title}</p>
                          <p className="max-w-[280px] truncate text-xs text-slate-500">
                            {item.category?.name || 'Uncategorised'} · {item.locationText || 'Location not stated'}
                          </p>
                        </td>
                        <td><StatusBadge status={item.status} /></td>
                        <td><PriorityBadge priority={item.priority} /></td>
                        <td className="whitespace-nowrap text-xs text-slate-500">
                          {item.submittedAt ? new Date(item.submittedAt).toLocaleDateString() : 'Not recorded'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Requests by service area" description="Derived from the loaded request records." />
            <CardBody className="space-y-2.5">
              {Object.entries(summary.byCategory).length === 0 ? (
                <p className="text-sm text-slate-500">No request data loaded.</p>
              ) : (
                Object.entries(summary.byCategory)
                  .sort((left, right) => right[1] - left[1])
                  .map(([name, count]) => (
                    <div key={name} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                      <span className="truncate text-sm font-medium text-slate-700">{name}</span>
                      <Badge tone="green">{count}</Badge>
                    </div>
                  ))
              )}
              <p className="pt-2 text-xs leading-5 text-slate-400">
                Counts cover the request records loaded for this session (up to {PAGE_SIZE * MAX_PAGES}).
              </p>
            </CardBody>
          </Card>
        </div>
      </main>
      <Modal
        open={Boolean(selectedRequest)}
        onClose={closeRequest}
        closeDisabled={resolutionBusy}
        title={selectedRequest ? `${selectedRequest.referenceNumber} - ${selectedRequest.title}` : 'Request details'}
        description="Resolution review, closure and reopening"
        size="lg"
      >
        {selectedRequest && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedRequest.status} />
              <PriorityBadge priority={selectedRequest.priority} />
              <span className="text-xs text-slate-500">{selectedRequest.category?.name || 'Uncategorised'}</span>
            </div>
            <p className="text-sm text-slate-600">{selectedRequest.locationText || 'Location not stated'}</p>
            <ResolutionReviewPanel
              key={selectedRequest.id}
              requestId={selectedRequest.id}
              requestStatus={selectedRequest.status}
              onChanged={() => void load()}
              onBusyChange={setResolutionBusy}
            />
          </div>
        )}
      </Modal>
    </RoleWorkspaceLayout>
  );
}
