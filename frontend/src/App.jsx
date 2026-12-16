import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { ProtectedRoute, RoleProtectedRoute, AuthLoading } from '@/components/RouteGuards';
import { LoginPage } from '@/pages/LoginPage';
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
import { AdminTeamsPage } from '@/pages/admin/AdminTeamsPage';
import { AdminLocationsPage } from '@/pages/admin/AdminLocationsPage';
import { AdminAnnouncementsPage } from '@/pages/admin/AdminAnnouncementsPage';
import { AdminNotificationsPage } from '@/pages/admin/AdminNotificationsPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminAuditLogsPage } from '@/pages/admin/AdminAuditLogsPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
function HomeRedirect() {
    const { user, loading } = useAuth();
    if (loading)
        return <AuthLoading />;
    return (<Navigate to={user ? (user.roles.length > 1 ? '/choose-role' : '/workspace') : '/login'} replace/>);
}
export default function App() {
    return (<Routes>
      <Route path="/" element={<HomeRedirect />}/>
      <Route path="/login" element={<LoginPage />}/>
      <Route path="/reset-password" element={<PasswordResetPage />}/>
      <Route path="/unauthorized" element={<UnauthorizedPage />}/>

      <Route element={<ProtectedRoute />}>
        <Route path="/choose-role" element={<RoleSelectionPage />}/>
        <Route path="/profile" element={<ProfilePage />}/>
        <Route path="/notifications" element={<NotificationsPage />}/>

        {/* General workspace entry point for all authenticated roles */}
        <Route element={<RoleProtectedRoute allowedRoles={[
                'STUDENT',
                'INSTRUCTOR',
                'ADMIN_STAFF',
                'COORDINATOR',
                'TECHNICIAN',
                'SUPERVISOR',
                'SYSTEM_ADMIN',
                'MANAGEMENT',
            ]}/>}>
          <Route path="/workspace" element={<WorkspacePage />}>
            <Route index element={<AdminOverviewPage />}/>
          </Route>
        </Route>

        {/* System Administrator nested modules */}
        <Route element={<RoleProtectedRoute allowedRoles={['SYSTEM_ADMIN']}/>}>
          <Route path="/workspace" element={<WorkspacePage />}>
            <Route path="users" element={<AdminUsersPage />}/>
            <Route path="requests" element={<AdminRequestsPage />}/>
            <Route path="categories" element={<AdminCategoriesPage />}/>
            <Route path="teams" element={<AdminTeamsPage />}/>
            <Route path="locations" element={<AdminLocationsPage />}/>
            <Route path="announcements" element={<AdminAnnouncementsPage />}/>
            <Route path="notifications" element={<AdminNotificationsPage />}/>
            <Route path="reports" element={<AdminReportsPage />}/>
            <Route path="audit-logs" element={<AdminAuditLogsPage />}/>
            <Route path="settings" element={<AdminSettingsPage />}/>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<main className="grid min-h-screen place-items-center">
            <div>
              <h1 className="text-2xl font-bold">Page not found</h1>
              <Link className="mt-3 inline-block text-emerald-800 underline" to="/">
                Return home
              </Link>
            </div>
          </main>}/>
    </Routes>);
}
