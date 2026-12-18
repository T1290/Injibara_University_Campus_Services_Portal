import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { canAccessRoles } from '@/utils/roleRouting';

export function AuthLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white px-5 py-3.5 text-sm font-medium text-emerald-900 shadow-sm"
      >
        <span
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-800 motion-reduce:animate-none"
        />
        Restoring your secure session...
      </div>
    </main>
  );
}

export function ProtectedRoute() {
  const { authenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoading />;
  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  // A temporary credential must be replaced before any workspace is reachable.
  if (user?.mustChangePassword && location.pathname !== '/first-login') {
    return <Navigate to="/first-login" replace />;
  }
  return <Outlet />;
}

/**
 * Restricts nested routes to an allowed role set. The active workspace role
 * must also be allowed, so a user with several roles cannot use one role's
 * selected workspace to open another role's guarded pages.
 */
export function RoleProtectedRoute({ allowedRoles = [] }) {
  const { user, activeRole } = useAuth();

  if (!canAccessRoles(user, allowedRoles, activeRole)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}
