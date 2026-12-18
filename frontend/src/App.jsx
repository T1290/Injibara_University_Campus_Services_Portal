import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { ProtectedRoute, RoleProtectedRoute, AuthLoading } from '@/components/RouteGuards';
import { LoginPage } from '@/pages/LoginPage';
import { FirstLoginPage } from '@/pages/FirstLoginPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { PasswordResetPage } from '@/pages/PasswordResetPage';
import { RoleSelectionPage } from '@/pages/RoleSelectionPage';
import { UnauthorizedPage } from '@/pages/UnauthorizedPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminRequestsPage } from '@/pages/admin/AdminRequestsPage';
import { AdminCategoriesPage } from '@/pages/admin/AdminCategoriesPage';
import { AdminServicesPage } from '@/pages/admin/AdminServicesPage';
import { AdminTeamsPage } from '@/pages/admin/AdminTeamsPage';
import { AdminLocationsPage } from '@/pages/admin/AdminLocationsPage';
import { AdminAnnouncementsPage } from '@/pages/admin/AdminAnnouncementsPage';
import { AdminNotificationsPage } from '@/pages/admin/AdminNotificationsPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminAuditLogsPage } from '@/pages/admin/AdminAuditLogsPage';
import { AdminPasswordRecoveryPage } from '@/pages/admin/AdminPasswordRecoveryPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { RolePageShell } from '@/components/layout/RolePageShell';

function HomeRedirect() {
  const { user, activeRole, loading } = useAuth();
  if (loading) return <AuthLoading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/first-login" replace />;

  const needsRoleChoice = (user.roles?.length ?? 0) > 1 && !activeRole;
  return <Navigate to={needsRoleChoice ? '/choose-role' : '/workspace'} replace />;
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <section className="surface-card inu-notif-enter w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-panel">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eef6f1] text-[#064E3B] ring-1 ring-[#064E3B]/15">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#064E3B]">
          INU CampServe
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#10233F]">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#64748B]">
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link
          to="/"
          className="btn-press mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-[#0b533b] px-5 text-sm font-bold text-white shadow-md shadow-[#0b533b]/20 transition hover:bg-[#08422f]"
        >
          Return home
        </Link>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<PasswordResetPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/first-login" element={<FirstLoginPage />} />
        <Route path="/choose-role" element={<RoleSelectionPage />} />

        {/* Shared pages keep the role's sidebar mounted while content changes */}
        <Route element={<RolePageShell />}>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>

        {/* Workspace shell: role-specific for everyone, with administrator modules nested */}
        <Route path="/workspace" element={<WorkspacePage />}>
          <Route index element={<AdminOverviewPage />} />

          {/* System Administrator nested modules */}
          <Route element={<RoleProtectedRoute allowedRoles={['SYSTEM_ADMIN']} />}>
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="requests" element={<AdminRequestsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="services" element={<AdminServicesPage />} />
            <Route path="teams" element={<AdminTeamsPage />} />
            <Route path="locations" element={<AdminLocationsPage />} />
            <Route path="announcements" element={<AdminAnnouncementsPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="password-recovery" element={<AdminPasswordRecoveryPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}