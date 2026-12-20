import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  MapPin,
  RefreshCw,
  Tags,
  UserRound,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/services/api';
import { reportApi } from '@/services/reportApi';
import { useAuth } from '@/contexts/useAuth';
import { formatCount, formatHours, formatPercent, normalizeOverview } from '@/utils/reportHelpers';
import { formatDisplayName } from '@/utils/format';
import ReportsOverview from '@/components/reports/ReportsOverview';
import ActiveNotices from '@/components/notices/ActiveNotices';
import RecentNotificationsCard from '@/components/notifications/RecentNotificationsCard';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import WelcomeBanner from '@/components/dashboard/WelcomeBanner';
import QuickActions from '@/components/dashboard/QuickActions';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import StatCard from '@/components/ui/StatCard';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { PriorityBadge, StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime } from '@/components/admin/adminFormatters';

export function ManagementWorkspace() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState({ categories: [], locations: [] });
  const [overview, setOverview] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const loadSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    try {
      const [categoriesRes, locationsRes, overviewRes, requestsRes] = await Promise.all([
        api.get('/catalog/categories'),
        api.get('/catalog/locations'),
        reportApi.getOverview(),
        reportApi.getRequests({ page: 1, pageSize: 5 }),
      ]);
      if (seq !== loadSeqRef.current) return;
      setCatalog({
        categories: categoriesRes.data.data?.categories ?? [],
        locations: locationsRes.data.data?.locations ?? [],
      });
      setOverview(normalizeOverview(overviewRes));
      setRecentRequests(Array.isArray(requestsRes?.items) ? requestsRes.items : []);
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

    Promise.all([
      api.get('/catalog/categories'),
      api.get('/catalog/locations'),
      reportApi.getOverview(),
      reportApi.getRequests({ page: 1, pageSize: 5 }),
    ])
      .then(([categoriesRes, locationsRes, overviewRes, requestsRes]) => {
        if (!current || seq !== loadSeqRef.current) return;
        setCatalog({
          categories: categoriesRes.data.data?.categories ?? [],
          locations: locationsRes.data.data?.locations ?? [],
        });
        setOverview(normalizeOverview(overviewRes));
        setRecentRequests(Array.isArray(requestsRes?.items) ? requestsRes.items : []);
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
    void loadData();
  };

  const summary = overview?.summary ?? {};
  const openWorkload =
    (summary.pendingRequests ?? 0) +
    (summary.assigned ?? 0) +
    (summary.inProgress ?? 0) +
    (summary.escalated ?? 0);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return catalog.categories;
    return catalog.categories.filter((category) =>
      [category.name, category.code]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(term)),
    );
  }, [catalog.categories, search]);

  const filteredLocations = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return catalog.locations;
    return catalog.locations.filter((location) =>
      [location.name, location.building, location.block]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(term)),
    );
  }, [catalog.locations, search]);

  const activeCategoriesCount = catalog.categories.filter((c) => c.isActive !== false).length;
  const activeLocationsCount = catalog.locations.filter((l) => l.isActive !== false).length;

  return (
    <RoleWorkspaceLayout
      eyebrow="University management"
      title="Institutional insight"
      subtitle="Read-only executive overview & reporting"
      navItems={[
        { href: '#overview', label: 'Overview' },
        { href: '#recent-activity', label: 'Service activity' },
        { href: '#reports', label: 'Reports' },
        { href: '#catalog', label: 'Reference data' },
        { href: '/notifications', label: 'Notifications' },
        { href: '/profile', label: 'My Profile' },
        { href: '/settings', label: 'Settings' },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Filter categories or locations"
    >
      <main
        id="overview"
        className="mx-auto w-full max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-9 lg:px-8"
      >
        <WelcomeBanner
          eyebrow="University management"
          title={`Welcome, ${formatDisplayName(user?.fullName) || 'Management user'}`}
          description="Authorised read-only access to institutional service metrics, trends, and campus reference catalogs."
          actions={
            <>
              <a
                href="#reports"
                className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#10233F] shadow-sm transition hover:bg-[#F0C22A] active:bg-[#CA8A04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D66A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#043F30]"
              >
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                Institutional reports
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
                label: 'Institutional reports',
                description: 'Inspect completion rates, trends, and team metrics',
                icon: BarChart3,
                to: '#reports',
              },
              {
                label: 'Recent service activity',
                description: 'Review latest campus service requests (read-only)',
                icon: ClipboardList,
                to: '#recent-activity',
              },
              {
                label: 'Service reference data',
                description: 'Inspect active service categories and campus locations',
                icon: Tags,
                to: '#catalog',
              },
              {
                label: 'Notifications',
                description: 'Review account and institutional updates',
                icon: Bell,
                to: '/notifications',
              },
            ]}
          />
        </div>

        <ActiveNotices />

        {error ? (
          <div className="inu-notif-enter">
            <Alert type="error" title="Could not load executive overview" onDismiss={() => setError('')}>
              {error}
            </Alert>
          </div>
        ) : null}

        <section
          aria-label="Institutional KPIs"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:inu-notif-enter [&>*]:tabular-nums"
        >
          <StatCard
            label="Total service requests"
            value={loading ? 'â€”' : formatCount(summary.totalRequests)}
            icon={ClipboardList}
            tone="green"
            hint="All recorded campus requests"
          />
          <StatCard
            label="Open & active workload"
            value={loading ? 'â€”' : formatCount(openWorkload)}
            icon={Clock3}
            tone="amber"
            hint="Pending, assigned, in progress, or escalated"
          />
          <StatCard
            label="Completion rate"
            value={loading ? 'â€”' : formatPercent(summary.completionRatePercent)}
            icon={CheckCircle2}
            tone="sky"
            hint="Closed relative to eligible requests"
          />
          <StatCard
            label="Avg. resolution time"
            value={loading ? 'â€”' : formatHours(summary.averageResolutionHours)}
            icon={BarChart3}
            tone="gold"
            hint="Average hours from submission to resolution"
          />
        </section>

        <div
          id="recent-activity"
          className="scroll-mt-24 grid gap-5 xl:grid-cols-[1.55fr_0.75fr]"
        >
          <section className="surface-card min-w-0 overflow-hidden">
            {loading && recentRequests.length > 0 && (
              <div className="inu-skeleton h-1 w-full" aria-hidden="true" />
            )}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-[#10233F]">Recent Service Activity</h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Read-only snapshot of latest campus service requests
                </p>
              </div>
              <a href="#reports" className="link text-xs">
                Full Reports
              </a>
            </div>
            {loading && recentRequests.length === 0 ? (
              <LoadingState label="Loading recent service activity..." />
            ) : recentRequests.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No service requests recorded"
                description="Institutional request activity will appear here as requests are submitted."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[600px] text-xs">
                  <thead>
                    <tr>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3">Service</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRequests.map((item) => (
                      <tr key={item.id} className="text-[#10233F]">
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] font-bold text-[#064E3B]">
                          {item.referenceNumber}
                        </td>
                        <td className="max-w-[200px] px-5 py-3">
                          <p className="truncate font-semibold">{item.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                            {formatDateTime(item.submittedAt)}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-[#64748B]">
                          {item.category?.name || 'Uncategorised'}
                        </td>
                        <td className="px-5 py-3">
                          <PriorityBadge priority={item.priority} />
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={item.status} />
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
            description="Updates delivered to your account"
            activityTitle="Reference Catalog Summary"
            activityContent={
              <ul className="space-y-2 tabular-nums">
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Active service categories</span>
                  <span className="font-bold text-[#064E3B]">
                    {activeCategoriesCount} / {catalog.categories.length}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Registered campus locations</span>
                  <span className="font-bold text-[#064E3B]">
                    {activeLocationsCount} / {catalog.locations.length}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Escalated requests</span>
                  <span className="font-bold text-rose-700">
                    {formatCount(summary.escalated)}
                  </span>
                </li>
              </ul>
            }
          />
        </div>

        <div id="reports" className="scroll-mt-24">
          <ReportsOverview
            title="Institutional reporting"
            description="Live campus service metrics for university management."
          />
        </div>

        <div id="catalog" className="scroll-mt-24 grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Service categories"
              icon={Tags}
              description="Active and inactive campus service areas."
            />
            {loading ? (
              <LoadingState label="Loading service categories..." />
            ) : filteredCategories.length === 0 ? (
              <EmptyState icon={Tags} title="No service categories available" />
            ) : (
              <CardBody className="space-y-2">
                {filteredCategories.map((category) => (
                  <div
                    key={category.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 transition hover:bg-[#f1f7f4]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {category.name}
                      </p>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">
                        {category.code}
                      </p>
                    </div>
                    <Badge tone={category.isActive === false ? 'slate' : 'green'}>
                      {category.isActive === false ? 'Inactive' : 'Active'}
                    </Badge>
                  </div>
                ))}
              </CardBody>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Campus locations"
              icon={MapPin}
              description="Registered campus service locations."
            />
            {loading ? (
              <LoadingState label="Loading campus locations..." />
            ) : filteredLocations.length === 0 ? (
              <EmptyState icon={Building2} title="No campus locations available" />
            ) : (
              <CardBody className="space-y-2">
                {filteredLocations.slice(0, 30).map((location) => (
                  <div
                    key={location.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 transition hover:bg-[#f1f7f4]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {location.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {[location.building, location.block].filter(Boolean).join(', ') ||
                          'Campus location'}
                      </p>
                    </div>
                    <Badge tone={location.isActive === false ? 'slate' : 'green'}>
                      {location.isActive === false ? 'Inactive' : 'Active'}
                    </Badge>
                  </div>
                ))}
                {filteredLocations.length > 30 && (
                  <p className="pt-1 text-center text-xs text-[#64748B] tabular-nums">
                    Showing 30 of {filteredLocations.length} locations â€” use the search bar
                    to narrow results.
                  </p>
                )}
              </CardBody>
            )}
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Access & Governance Scope"
            icon={UserRound}
            description="Read-only management oversight boundary."
          />
          <CardBody>
            <p className="text-sm leading-6 text-slate-600">
              University Management accounts provide read-only institutional visibility across
              live reporting metrics, service trends, active notices, and campus service
              catalogs. Operational assignments, user administration, and request mutations
              remain restricted to their designated roles.
            </p>
          </CardBody>
        </Card>
      </main>
    </RoleWorkspaceLayout>
  );
}