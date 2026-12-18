import {
  BarChart3,
  Bell,
  ChevronDown,
  Circle,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import NotificationBell from '@/components/notifications/NotificationBell';
import universityLogo from '@/assets/Injibara_University_Logo_Transparent.png';
import { useAuth } from '@/contexts/useAuth';
import { formatDisplayName } from '@/utils/format';
import LogoutConfirmModal from '@/components/auth/LogoutConfirmModal';

function iconForLabel(label = '') {
  const value = label.toLowerCase();
  if (value.includes('dashboard') || value.includes('overview')) return LayoutDashboard;
  if (value.includes('request') || value.includes('work') || value.includes('assignment')) return ClipboardList;
  if (value.includes('notification')) return Bell;
  if (value.includes('profile')) return UserRound;
  if (value.includes('setting')) return Settings;
  if (value.includes('report')) return BarChart3;
  if (value.includes('service') || value.includes('catalog') || value.includes('categor')) return FolderKanban;
  if (value.includes('help') || value.includes('support')) return LifeBuoy;
  return Circle;
}

export default function RoleWorkspaceLayout({
  eyebrow,
  title,
  subtitle,
  navItems = [],
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search dashboard',
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('inu-campserve.role-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const profileRef = useRef(null);
  const mobileCloseRef = useRef(null);
  const drawerReturnFocusRef = useRef(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const currentHref =
    location.hash || (location.pathname === '/workspace' && !location.hash ? '#overview' : location.pathname);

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

  const firstName = (user?.fullName || 'there').trim().split(/\s+/)[0];
  const initials = (user?.fullName || 'IU')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMobileOpen(false);
      setProfileOpen(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [location.pathname, location.hash]);

  // React Router updates the hash but does not scroll to the anchor itself.
  // Keep sidebar hash links and in-page quick actions usable on every role.
  useEffect(() => {
    if (!location.hash) return undefined;
    const id = decodeURIComponent(location.hash.slice(1));
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, location.pathname]);

  useEffect(() => {
    if (mobileOpen) {
      drawerReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      mobileCloseRef.current?.focus();
    } else if (drawerReturnFocusRef.current) {
      const previous = drawerReturnFocusRef.current;
      drawerReturnFocusRef.current = null;
      if (document.contains(previous)) previous.focus();
    }
  }, [mobileOpen]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#064E3B] text-emerald-50">
      <div className={`flex items-center border-b border-[#043F30] bg-[#043F30]/35 px-4 py-4 ${collapsed && !isMobile ? 'justify-center' : 'gap-3'}`}>
        <img
          src={universityLogo}
          alt="Injibara University"
          className="h-10 w-10 shrink-0 rounded-full bg-white p-0.5 object-contain"
        />
        {collapsed && !isMobile ? null : (
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">INU CampServe</p>
            <p className="truncate text-[11px] text-emerald-200">{eyebrow || 'Injibara University'}</p>
            <span className="mt-1.5 block h-0.5 w-8 rounded-full bg-[#EAB308]" aria-hidden="true" />
          </div>
        )}
      </div>

      <nav aria-label={`${eyebrow || 'Workspace'} navigation`} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon || iconForLabel(item.label);
          const [itemPath, itemHash] = (item.href || '').split('#');
          const isActive = item.onClick
            ? false
            : item.href?.startsWith('#')
            ? location.pathname === '/workspace' && (currentHref === item.href || (!location.hash && item.href === '#overview'))
            : itemHash
              ? location.pathname === itemPath && location.hash === `#${itemHash}`
              : location.pathname === itemPath && !location.hash;
          const className = `flex w-full items-center rounded-xl px-3 py-2.5 text-sm transition-colors duration-200 ease-out motion-reduce:transition-none ${
            collapsed && !isMobile ? 'justify-center' : 'gap-3'
          } ${
            isActive
              ? 'relative bg-[#087A55] font-semibold text-white shadow-sm before:absolute before:left-0 before:h-5 before:w-1 before:rounded-r-full before:bg-[#EAB308]'
              : 'font-medium text-emerald-50/90 hover:bg-[#075C43] hover:text-white'
          }`;
          const content = (
            <>
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {collapsed && !isMobile ? null : <span className="truncate">{item.label}</span>}
            </>
          );

          if (item.onClick) {
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  item.onClick();
                }}
                title={collapsed && !isMobile ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={className}
              >
                {content}
              </button>
            );
          }

          if (item.href?.startsWith('#')) {
            return (
              <Link
                key={item.label}
                to={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed && !isMobile ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={className}
              >
                {content}
              </Link>
            );
          }

          return (
            <Link
              key={item.label}
              to={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={className}
            >
              {content}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#043F30] bg-[#043F30]/35 p-3">
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          title={collapsed && !isMobile ? 'Sign out' : undefined}
          className={`flex w-full items-center rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-100 transition-colors duration-200 hover:bg-[#075C43] hover:text-white motion-reduce:transition-none ${collapsed && !isMobile ? 'justify-center' : 'gap-3'}`}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {collapsed && !isMobile ? null : 'Sign out'}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex min-h-screen bg-canvas text-slate-900">
        <aside className={`hidden shrink-0 transition-[width] duration-200 ease-out lg:block ${collapsed ? 'w-[76px]' : 'w-[248px]'}`}>
          <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close navigation"
              className="animate-fade-in absolute inset-0 bg-[#10233F]/50"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 h-full w-[272px] max-w-[85vw] shadow-2xl">
              <button
                ref={mobileCloseRef}
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-emerald-100 transition-colors duration-150 hover:bg-[#075C43] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              {sidebarContent(true)}
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  className="rounded-lg border border-slate-200 p-2 text-slate-700 transition-colors duration-150 hover:bg-slate-50 lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((current) => {
                      const next = !current;
                      try {
                        localStorage.setItem('inu-campserve.role-sidebar-collapsed', String(next));
                      } catch {
                        // Ignore storage errors
                      }
                      return next;
                    })
                  }
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="hidden rounded-lg border border-slate-200 p-2 text-slate-700 transition-colors duration-150 hover:bg-slate-50 lg:inline-flex"
                >
                  {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-inu-700">{eyebrow}</p>
                  <h1 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">{title}</h1>
                  {subtitle ? <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p> : null}
                </div>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                {onSearchChange ? (
                  <label className="relative hidden md:block">
                    <span className="sr-only">{searchPlaceholder}</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={searchValue}
                      onChange={(event) => onSearchChange(event.target.value)}
                      placeholder={searchPlaceholder}
                      className="h-9 w-48 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 outline-none transition-colors duration-150 focus:border-inu-500 focus:bg-white focus:ring-2 focus:ring-inu-100 lg:w-64"
                    />
                  </label>
                ) : null}
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-bold text-slate-800">{formatDisplayName(firstName)}</p>
                  <p className="text-[10px] text-slate-500">{eyebrow}</p>
                </div>
                <NotificationBell />
                <div ref={profileRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileOpen((open) => !open)}
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    aria-label="Open profile menu"
                    className="flex items-center gap-1 rounded-xl p-2 text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-inu-700"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-inu-700 text-xs font-bold text-white">
                      {initials}
                    </span>
                    <ChevronDown className={`hidden h-3.5 w-3.5 transition-transform duration-150 sm:block ${profileOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {profileOpen ? (
                    <div
                      role="menu"
                      className="animate-fade-in absolute right-0 z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lift"
                    >
                      <p className="px-2 py-2 text-xs font-semibold text-slate-500">{user?.email}</p>
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50"
                      >
                        <UserRound className="h-4 w-4" />
                        Profile and security
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setLogoutOpen(true)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </header>
          {children}
        </div>
      </div>
      {logoutOpen ? (
        <LogoutConfirmModal
          open={logoutOpen}
          busy={logoutBusy}
          onCancel={() => setLogoutOpen(false)}
          onConfirm={() => void signOut()}
        />
      ) : null}
    </>
  );
}