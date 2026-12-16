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
import { useState } from 'react';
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
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-800">INU CampServe</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{user.fullName}</p>
          </div>
          <button
            onClick={() => setLogoutOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </header>
      <section className="mx-auto max-w-3xl px-5 py-14">
        <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 text-amber-700">
            <ShieldCheck className="h-6 w-6" />
            <span className="text-sm font-bold">Workspace unavailable</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            No supported CampServe role on this account
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            You are signed in as <span className="font-semibold">{user.email}</span>, but none of your
            assigned roles is enabled for this portal. Contact the university system administrator if
            you believe this is an error.
          </p>
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
            Supported roles: Student, Instructor, Administrative Staff, Service Desk Coordinator,
            Service Technician, Service Supervisor, University Management and System Administrator.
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
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  if (!user) return <Navigate to="/login" replace />;

  const roles = roleCodesFromUser(user);

  const signOut = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLogoutBusy(false);
      setLogoutOpen(false);
    }
  };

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

  if (currentRole === 'SYSTEM_ADMIN') {
    return <AdminLayout />;
  }
  if (currentRole === 'COORDINATOR') {
    return <CoordinatorWorkspace user={user} onSignOut={signOut} />;
  }
  if (currentRole === 'TECHNICIAN') {
    return <TechnicianWorkspace user={user} onSignOut={signOut} />;
  }
  if (currentRole === 'STUDENT' || currentRole === 'INSTRUCTOR' || currentRole === 'ADMIN_STAFF') {
    return <StudentWorkspace user={user} role={currentRole} onSignOut={signOut} />;
  }
  if (currentRole === 'SUPERVISOR') {
    return <SupervisorWorkspace />;
  }
  if (currentRole === 'MANAGEMENT') {
    return <ManagementWorkspace />;
  }

  return <UnsupportedRole user={user} onSignOut={signOut} />;
}
