import { Link, useNavigate } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { useAuth } from '@/contexts/useAuth';
import logo from '@/assets/Injibara_University_Logo_Transparent.png';
import Button from '@/components/ui/Button';
import NotificationBell from '@/components/notifications/NotificationBell';
import LogoutConfirmModal from '@/components/auth/LogoutConfirmModal';
import { useState } from 'react';

export default function WorkspaceTopBar({ eyebrow = 'INU CampServe', title, subtitle }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const roleLabel = user?.roles?.map((role) => role.name).join(' / ');
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const handleSignOut = async () => {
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

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <img src={logo} alt="Injibara University" className="h-10 w-10 shrink-0 rounded-full object-contain" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-inu-700">{eyebrow}</p>
            <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900">{title}</h1>
            {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="mr-1 hidden text-right sm:block">
            <p className="text-xs font-bold text-slate-800">{user?.fullName}</p>
            <p className="text-[11px] text-slate-500">{roleLabel || 'Campus Services'}</p>
          </div>
          <NotificationBell />
          <Link
            to="/profile"
            className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-inu-700"
            aria-label="Profile"
          >
            <UserRound className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
          <Button variant="secondary" size="sm" icon={LogOut} onClick={() => setLogoutOpen(true)}>
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </div>
      <LogoutConfirmModal
        open={logoutOpen}
        busy={logoutBusy}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void handleSignOut()}
      />
    </header>
  );
}
