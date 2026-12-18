import { useCallback, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { CoordinatorWorkspace } from '@/pages/coordinator/CoordinatorWorkspace';
import { StudentWorkspace } from '@/pages/student/StudentWorkspace';
import { TechnicianWorkspace } from '@/pages/technician/TechnicianWorkspace';
import { SupervisorWorkspace } from '@/pages/supervisor/SupervisorWorkspace';
import { ManagementWorkspace } from '@/pages/management/ManagementWorkspace';
import { resolveActiveRole, roleCodesFromUser } from '@/utils/roleRouting';
import { formatDisplayName } from '@/utils/format';
import LogoutConfirmModal from '@/components/auth/LogoutConfirmModal';

function UnsupportedRole({ user, onSignOut }) {
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const confirmSignOut = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await onSignOut();
    } finally {
      setLogoutBusy(false);
      setLogoutOpen(false);
    }
  };

  return (
    <>
      <main className="min-h-screen bg-[#f4f8f6]">
        <header className="border-b border-[#e0ebe5] bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#064E3B]">
                INU CampServe
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0f233a]">
                {formatDisplayName(user.fullName)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="btn-press inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#d6e0e6] bg-white px-3.5 py-2 text-sm font-semibold text-[#0f233a] transition hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </header>
        <section className="mx-auto max-w-3xl px-5 py-14">
          <div className="surface-card inu-notif-enter rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
            <div className="flex items-center gap-3 text-amber-700">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              <span className="text-sm font-bold">Workspace unavailable</span>
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#0f233a]">
              No supported CampServe role on this account
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#4b5e6f]">
              You are signed in as{' '}
              <span className="font-semibold text-[#0f233a]">{user.email}</span>, but none
              of your assigned roles is enabled for this portal. Contact the university
              system administrator if you believe this is an error.
            </p>
            <p className="mt-4 rounded-xl bg-[#f4f8f6] p-4 text-xs leading-5 text-[#5d7080]">
              Supported roles: Student, Instructor, Administrative Staff, Service Desk
              Coordinator, Service Technician, Service Supervisor, University Management and
              System Administrator.
            </p>
          </div>
        </section>
      </main>
      <LogoutConfirmModal
        open={logoutOpen}
        busy={logoutBusy}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void confirmSignOut()}
      />
    </>
  );
}

export function WorkspacePage() {
  const { user, activeRole, logout } = useAuth();
  const navigate = useNavigate();
  const [logoutBusy, setLogoutBusy] = useState(false);

  const signOut = useCallback(async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLogoutBusy(false);
    }
  }, [logout, logoutBusy, navigate]);

  if (!user) return <Navigate to="/login" replace />;

  const roles = roleCodesFromUser(user);

  if (roles.length === 0) {
    return <UnsupportedRole user={user} onSignOut={signOut} />;
  }

  // Multi-role accounts choose a workspace first; the choice is a preference,
  // never an authentication credential.
  if (roles.length > 1 && !activeRole) {
    return <Navigate to="/choose-role" replace />;
  }

  const currentRole = resolveActiveRole(user, activeRole);
  if (!currentRole) {
    return <UnsupportedRole user={user} onSignOut={signOut} />;
  }

  switch (currentRole) {
    case 'SYSTEM_ADMIN':
      return <AdminLayout />;
    case 'COORDINATOR':
      return <CoordinatorWorkspace user={user} onSignOut={signOut} />;
    case 'TECHNICIAN':
      return <TechnicianWorkspace user={user} onSignOut={signOut} />;
    case 'STUDENT':
    case 'INSTRUCTOR':
    case 'ADMIN_STAFF':
      return <StudentWorkspace user={user} role={currentRole} onSignOut={signOut} />;
    case 'SUPERVISOR':
      return <SupervisorWorkspace />;
    case 'MANAGEMENT':
      return <ManagementWorkspace />;
    default:
      return <UnsupportedRole user={user} onSignOut={signOut} />;
  }
}