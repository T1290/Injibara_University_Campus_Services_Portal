import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { AdminLayout } from '@/components/admin/AdminLayout';
import RoleWorkspaceLayout from '@/layouts/RoleWorkspaceLayout';
import BackToWorkspaceButton from '@/components/ui/BackToWorkspaceButton';
import { resolveActiveRole, workspaceLabelFor } from '@/utils/roleRouting';

/**
 * Persistent shell for the shared authenticated pages (profile, settings,
 * notifications). It keeps the role-appropriate sidebar mounted while the
 * nested route content changes, instead of each page rendering its own frame.
 */
const PAGE_META = {
  '/profile': {
    title: 'Profile and security',
    subtitle: 'Your account details and password',
  },
  '/settings': {
    title: 'Settings',
    subtitle: 'Account security and workspace preferences',
  },
  '/notifications': {
    title: 'Notifications',
    subtitle: 'Updates about your requests and assignments',
  },
};

const SHARED_NAV_ITEMS = [
  { href: '/workspace', label: 'Dashboard' },
  { href: '/notifications', label: 'Notifications' },
  { href: '/profile', label: 'Profile' },
  { href: '/settings', label: 'Settings' },
];

export function RolePageShell() {
  const { user, activeRole } = useAuth();
  const location = useLocation();
  const role = resolveActiveRole(user, activeRole);
  const meta = PAGE_META[location.pathname] ?? { title: 'Workspace', subtitle: '' };

  // The administrator workspace already uses a full persistent shell.
  if (role === 'SYSTEM_ADMIN') {
    return <AdminLayout />;
  }

  return (
    <RoleWorkspaceLayout
      eyebrow={workspaceLabelFor(role)}
      title={meta.title}
      subtitle={meta.subtitle}
      navItems={SHARED_NAV_ITEMS}
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <BackToWorkspaceButton className="mb-5" />
        <Outlet />
      </div>
    </RoleWorkspaceLayout>
  );
}
