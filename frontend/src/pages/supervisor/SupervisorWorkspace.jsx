import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  ClipboardList,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/services/api';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import WelcomeBanner from '@/components/dashboard/WelcomeBanner';
import QuickActions from '@/components/dashboard/QuickActions';
import RecentNotificationsCard from '@/components/notifications/RecentNotificationsCard';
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
import { formatDateTime } from '@/components/admin/adminFormatters';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const ACTIVE_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'AWAITING_INFORMATION',
  'ASSIGNED',
  'IN_PROGRESS',
  'ESCALATED',
  'REOPENED',
];

export function SupervisorWorkspace() {
  const [requests, setRequests] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [resolutionBusy, setResolutionBusy] = useState(false);
  const loadSeqRef = useRef(0);

  const openRequest = (request) => {
    setResolutionBusy(false);
    setSelectedRequest(request);
  };

  const closeRequest = () => {
    setSelectedRequest(null);
    setResolutionBusy(false);
  };

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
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

      if (seq !== loadSeqRef.current) return;
      setRequests(items);
      setTotal(firstData.pagination?.total ?? items.length);
      setError('');
    } catch (loadError) {
      if (seq !== loadSeqRef.current) return;
      setError(getApiErrorMessage(loadError));
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let current = true;
    const seq = ++loadSeqRef.current;

    api
      .get('/requests', { params: { page: 1, pageSize: PAGE_SIZE } })
      .then(async (first) => {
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

        if (!current || seq !== loadSeqRef.current) return;
        setRequests(items);
        setTotal(firstData.pagination?.total ?? items.length);
        setError('');
      })
      .catch((loadError) => {
        if (!current || seq !== loadSeqRef.current) return;
        setError(getApiErrorMessage(loadError));
      })
      .finally(() => {
        if (current && seq === loadSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      current = false;
      loadSeqRef.current += 1;
    };
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey((value) => value + 1);
    void load();
  };

  const summary = useMemo(() => {
    const active = requests.filter((item) => ACTIVE_STATUSES.includes(item.status)).length;
    const escalated = requests.filter(
      (item) => item.status === 'ESCALATED' || item.isEscalated,
    ).length;
    const resolved = requests.filter((item) =>
      ['RESOLVED', 'CLOSED'].includes(item.status),
    ).length;
    const byCategory = requests.reduce((accumulator, item) => {
      const name = item.category?.name || 'Uncategorised';
      accumulator[name] = (accumulator[name] || 0) + 1;
      return accumulator;
    }, {});
    return { active, escalated, resolved, byCategory };
  }, [requests]);

  const priorityOversight = useMemo(() => {
    const escalatedItems = requests.filter(
      (item) => item.status === 'ESCALATED' || item.isEscalated,
    );
    const activeItems = requests.filter(
      (item) =>
        ACTIVE_STATUSES.includes(item.status) &&
        item.status !== 'ESCALATED' &&
        !item.isEscalated,
    );
    return [...escalatedItems, ...activeItems].slice(0, 5);
  }, [requests]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return requests;
    return requests.filter((item) =>
      [
        item.referenceNumber,
        item.title,
        item.requester?.fullName,
        item.category?.name,
        item.locationText,
        item.status,
      ]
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
        { href: '/profile', label: 'My Profile' },
        { href: '/settings', label: 'Settings' },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search oversight queue"
    >
      <main
        id="overview"
        className="mx-auto w-full max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-9 lg:px-8"
      >
        <WelcomeBanner
          eyebrow="Supervisor workspace"
          title="Service request oversight"
          description="Monitor active work, escalated cases and resolution progress across campus service teams."
          actions={
            <>
              <a
                href="#requests"
                className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Inspect queue ({summary.escalated} escalated)
              </a>
              <Button
                variant="banner"
                icon={RefreshCw}
                onClick={handleRefresh}
                disabled={loading}
                className="btn-press"
              >
                {loading ? 'Refreshing...' : 'Refresh'}
              </Button>
            </>
          }
        />

        <div id="quick-actions" className="scroll-mt-24">
          <QuickActions
            actions={[
              {
                label: 'Inspect request queue',
                description: 'Review escalated cases and resolution approvals',
                icon: ClipboardList,
                to: '#requests',
              },
              {
                label: 'Oversight reports',
                description: 'Review operational SLA and resolution metrics',
                icon: BarChart3,
                to: '#reports',
              },
              {
                label: 'Notifications',
                description: 'Check escalation and resolution alerts',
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

        {error ? (
          <div className="inu-notif-enter">
            <Alert
              type="error"
              title="Could not load service requests"
              onDismiss={() => setError('')}
            >
              {error}
            </Alert>
          </div>
        ) : null}

        <section
          aria-label="Supervisor oversight summary"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:inu-notif-enter [&>*]:tabular-nums"
        >
          <StatCard
            label="Total requests"
            value={loading ? 'â€”' : total}
            icon={ClipboardList}
            tone="green"
            hint="Visible to your oversight role"
          />
          <StatCard
            label="Active"
            value={loading ? 'â€”' : summary.active}
            icon={Activity}
            tone="sky"
            hint="In an open workflow state"
          />
          <StatCard
            label="Escalated"
            value={loading ? 'â€”' : summary.escalated}
            icon={ShieldAlert}
            tone="rose"
            hint="Require supervisor attention"
          />
          <StatCard
            label="Resolved / closed"
            value={loading ? 'â€”' : summary.resolved}
            icon={ClipboardList}
            tone="gold"
            hint="Recorded outcomes"
          />
        </section>

        <div className="grid gap-5 xl:grid-cols-[1.55fr_0.75fr]">
          <section className="surface-card min-w-0 overflow-hidden">
            {loading && priorityOversight.length > 0 && (
              <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
            )}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-[#10233F]">
                  Priority Oversight Activity
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Escalated and active requests requiring supervisor review
                </p>
              </div>
              <a href="#requests" className="link text-xs">
                View All
              </a>
            </div>
            {loading && priorityOversight.length === 0 ? (
              <LoadingState label="Loading oversight activity..." />
            ) : priorityOversight.length === 0 ? (
              <EmptyState
                title="No active oversight items"
                description="Escalated and active requests will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[620px] text-xs">
                  <thead>
                    <tr>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3">Request</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priorityOversight.map((item) => (
                      <tr key={item.id} className="text-[#10233F]">
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#064E3B]">
                          {item.referenceNumber}
                        </td>
                        <td className="max-w-[210px] px-5 py-3">
                          <p className="truncate font-semibold">{item.title}</p>
                          <p className="mt-0.5 truncate text-[11px] text-[#64748B] tabular-nums">
                            {item.category?.name || 'Uncategorised'} ·{' '}
                            {formatDateTime(item.submittedAt)}
                          </p>
                        </td>
                        <td className="px-5 py-3">
                          <PriorityBadge priority={item.priority} />
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() => openRequest(item)}
                            className="btn-press inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#DCE5E0] bg-white px-2.5 py-1.5 font-semibold text-[#064E3B] transition hover:bg-[#EAF5EF]"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <RecentNotificationsCard
            autoLoad
            refreshKey={refreshKey}
            description="Escalation and resolution alerts"
            activityTitle="Oversight Breakdown"
            activityContent={
              <ul className="space-y-2 tabular-nums">
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Escalated cases</span>
                  <span className="font-bold text-rose-700">{summary.escalated}</span>
                </li>
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Active requests</span>
                  <span className="font-bold text-[#10233F]">{summary.active}</span>
                </li>
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Resolved / closed</span>
                  <span className="font-bold text-[#064E3B]">{summary.resolved}</span>
                </li>
              </ul>
            }
          />
        </div>

        <div id="reports" className="scroll-mt-24">
          <ReportsOverview
            title="Oversight reports"
            description="Operational summaries visible to the supervisor role."
          />
        </div>

        <div id="requests" className="scroll-mt-24 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Card className="overflow-hidden">
            {loading && requests.length > 0 && (
              <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
            )}
            <CardHeader
              title="Requests"
              description={`${filtered.length} shown of ${requests.length} loaded`}
              actions={
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search reference, title, category"
                    aria-label="Search requests"
                    className="h-9 w-full min-w-[220px] rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 transition focus:border-inu-500 focus:outline-none focus:ring-2 focus:ring-inu-200"
                  />
                </div>
              }
            />
            {loading && requests.length === 0 ? (
              <LoadingState label="Loading requests..." />
            ) : filtered.length === 0 ? (
              <EmptyState
                title="No requests found"
                description="No campus service requests match your current view."
              />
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
                      <tr
                        key={item.id}
                        onClick={() => openRequest(item)}
                        className="cursor-pointer"
                      >
                        <td className="whitespace-nowrap font-mono text-[11px] font-semibold text-inu-700">
                          {item.referenceNumber}
                        </td>
                        <td>
                          <p className="max-w-[280px] truncate font-semibold text-slate-800">
                            {item.title}
                          </p>
                          <p className="max-w-[280px] truncate text-xs text-slate-500">
                            {item.category?.name || 'Uncategorised'} ·{' '}
                            {item.locationText || 'Location not stated'}
                          </p>
                        </td>
                        <td>
                          <StatusBadge status={item.status} />
                        </td>
                        <td>
                          <PriorityBadge priority={item.priority} />
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {item.submittedAt
                            ? new Date(item.submittedAt).toLocaleDateString()
                            : 'Not recorded'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filtered.length > 100 && (
                  <p className="border-t border-slate-100 px-4 py-2.5 text-center text-xs text-slate-500 tabular-nums">
                    Showing first 100 of {filtered.length} matching requests â€” narrow your
                    search to inspect older records.
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Requests by service area"
              description="Derived from the loaded request records."
            />
            <CardBody className="space-y-2.5">
              {Object.entries(summary.byCategory).length === 0 ? (
                <p className="text-sm text-slate-500">No request data loaded.</p>
              ) : (
                Object.entries(summary.byCategory)
                  .sort((left, right) => right[1] - left[1])
                  .map(([name, count]) => (
                    <div
                      key={name}
                      className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 transition hover:bg-[#f1f7f4]"
                    >
                      <span className="truncate text-sm font-medium text-slate-700">
                        {name}
                      </span>
                      <Badge tone="green" className="tabular-nums">
                        {count}
                      </Badge>
                    </div>
                  ))
              )}
              <p className="pt-2 text-xs leading-5 text-slate-400">
                Counts cover the request records loaded for this session (up to{' '}
                {PAGE_SIZE * MAX_PAGES}).
              </p>
            </CardBody>
          </Card>
        </div>
      </main>
      <Modal
        open={Boolean(selectedRequest)}
        onClose={closeRequest}
        closeDisabled={resolutionBusy}
        title={
          selectedRequest
            ? `${selectedRequest.referenceNumber} - ${selectedRequest.title}`
            : 'Request details'
        }
        description="Resolution review, closure and reopening"
        size="lg"
      >
        {selectedRequest && (
          <div className="inu-notif-enter space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedRequest.status} />
              <PriorityBadge priority={selectedRequest.priority} />
              <span className="text-xs text-slate-500">
                {selectedRequest.category?.name || 'Uncategorised'}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              {selectedRequest.locationText || 'Location not stated'}
            </p>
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
