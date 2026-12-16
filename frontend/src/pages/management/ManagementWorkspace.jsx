import { useEffect, useState } from 'react';
import { BarChart3, Building2, MapPin, Tags } from 'lucide-react';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuth } from '@/contexts/useAuth';
import ReportsOverview from '@/components/reports/ReportsOverview';
import ActiveNotices from '@/components/notices/ActiveNotices';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import PageHeader from '@/components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';

export function ManagementWorkspace() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState({ categories: [], locations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([api.get('/catalog/categories'), api.get('/catalog/locations')])
      .then(([categoriesResponse, locationsResponse]) => {
        if (!active) return;
        setCatalog({
          categories: categoriesResponse.data.data?.categories ?? [],
          locations: locationsResponse.data.data?.locations ?? [],
        });
      })
      .catch((loadError) => {
        if (active) setError(getApiErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <RoleWorkspaceLayout
      eyebrow="University management"
      title="Institutional insight"
      subtitle="Read-only management view"
      navItems={[
        { href: '#overview', label: 'Overview' },
        { href: '#reports', label: 'Reports' },
        { href: '#catalog', label: 'Reference data' },
        { href: '/notifications', label: 'Notifications' },
        { href: '/profile', label: 'Profile' },
        { href: '/profile#account-settings', label: 'Settings' },
      ]}
    >
      <main id="overview" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <PageHeader
          eyebrow="University management"
          title={`Welcome, ${user?.fullName || 'management user'}`}
          description="Authorised read-only access to campus service information. Management reporting is subject to backend access policy."
        />

        <ActiveNotices className="mt-5" />

        <div id="reports" className="scroll-mt-24">
          <ReportsOverview title="Institutional reporting" description="Live campus service metrics for university management." />
        </div>

        {error ? (
          <Alert type="error" title="Could not load reference data" className="mt-5" onDismiss={() => setError('')}>
            {error}
          </Alert>
        ) : null}

        <div id="catalog" className="mt-6 scroll-mt-24 grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Service categories" icon={Tags} description="Active and inactive campus service areas." />
            {loading ? (
              <LoadingState label="Loading service categories..." />
            ) : catalog.categories.length === 0 ? (
              <EmptyState icon={Tags} title="No service categories available" />
            ) : (
              <CardBody className="space-y-2">
                {catalog.categories.map((category) => (
                  <div key={category.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{category.name}</p>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">{category.code}</p>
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
            <CardHeader title="Campus locations" icon={MapPin} description="Registered campus service locations." />
            {loading ? (
              <LoadingState label="Loading campus locations..." />
            ) : catalog.locations.length === 0 ? (
              <EmptyState icon={Building2} title="No campus locations available" />
            ) : (
              <CardBody className="space-y-2">
                {catalog.locations.slice(0, 30).map((location) => (
                  <div key={location.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{location.name}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {[location.building, location.block].filter(Boolean).join(', ') || 'Campus location'}
                      </p>
                    </div>
                    <Badge tone={location.isActive === false ? 'slate' : 'green'}>
                      {location.isActive === false ? 'Inactive' : 'Active'}
                    </Badge>
                  </div>
                ))}
              </CardBody>
            )}
          </Card>
        </div>

        <Card className="mt-5">
          <CardHeader title="Reporting access" icon={BarChart3} description="What this role can currently verify." />
          <CardBody>
            <p className="text-sm leading-6 text-slate-600">
              Your account is authorised for institutional reporting. When the management reporting
              endpoints are approved and implemented, request trends, service performance and recurring
              issue summaries will appear here. Until then, no figures are shown rather than presenting
              unverified or fabricated statistics.
            </p>
          </CardBody>
        </Card>
      </main>
    </RoleWorkspaceLayout>
  );
}
