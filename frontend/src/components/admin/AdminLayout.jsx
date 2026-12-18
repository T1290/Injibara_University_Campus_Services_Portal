import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  FolderKanban,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/useAuth';
import { adminApi } from '@/services/adminApi';
import universityLogo from '@/assets/Injibara_University_Logo_Transparent.png';
import { formatDisplayName } from '@/utils/format';
import { formatDateTime } from './adminFormatters';
import LogoutConfirmModal from '@/components/auth/LogoutConfirmModal';
import BackToWorkspaceButton from '@/components/ui/BackToWorkspaceButton';
import UserAvatar from '@/components/ui/UserAvatar';

const SIDEBAR_STORAGE_KEY = 'inu-campserve.admin-sidebar-collapsed';

/** One source of truth for account-menu typography and spacing. */
const ACCOUNT_MENU_ITEM_CLASS =
  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold leading-5 text-[#0f233a] transition-colors duration-150 hover:bg-slate-50';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { to: '/workspace', label: 'Dashboard', icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/workspace/requests', label: 'Service Requests', icon: ClipboardList },
      { to: '/workspace/categories', label: 'Service Categories', icon: FolderKanban },
      { to: '/workspace/services', label: 'Services', icon: Wrench },
      { to: '/workspace/teams', label: 'Service Teams', icon: UsersRound },
      { to: '/workspace/locations', label: 'Campus Locations', icon: MapPin },
    ],
  },
  {
    title: 'Governance',
    items: [
      { to: '/workspace/users', label: 'Users & Roles', icon: Users },
      { to: '/workspace/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/workspace/password-recovery', label: 'Password Recovery', icon: KeyRound },
      { to: '/workspace/notifications', label: 'Notifications', icon: Bell },
      { to: '/workspace/audit-logs', label: 'Audit Logs', icon: ScrollText },
    ],
  },
  {
    title: 'Insights',
    items: [
      { to: '/workspace/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/profile', label: 'My Profile', icon: UserRound },
      { to: '/workspace/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES = [
  { path: '/workspace/users', title: 'User Management' },
  { path: '/workspace/requests', title: 'Service Requests' },
  { path: '/workspace/categories', title: 'Service Categories' },
  { path: '/workspace/services', title: 'Services' },
  { path: '/workspace/teams', title: 'Service Teams' },
  { path: '/workspace/locations', title: 'Campus Locations' },
  { path: '/workspace/announcements', title: 'Announcements' },
  { path: '/workspace/notifications', title: 'Notifications' },
  { path: '/workspace/reports', title: 'Reports & Analytics' },
  { path: '/workspace/audit-logs', title: 'Audit Logs' },
  { path: '/workspace/password-recovery', title: 'Password Recovery Requests' },
  { path: '/workspace/settings', title: 'Settings' },
  { path: '/workspace', title: 'Dashboard' },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationKey = location.key || `${location.pathname}${location.search}${location.hash}`;

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [mobileOpenKey, setMobileOpenKey] = useState(null);
  const [notifOpenKey, setNotifOpenKey] = useState(null);
  const [profileOpenKey, setProfileOpenKey] = useState(null);

  const mobileOpen = mobileOpenKey === locationKey;
  const notifOpen = notifOpenKey === locationKey;
  const profileOpen = profileOpenKey === locationKey;

  const setMobileOpen = useCallback((open) => setMobileOpenKey(open ? locationKey : null), [locationKey]);
  const setNotifOpen = useCallback((open) => setNotifOpenKey(open ? locationKey : null), [locationKey]);
  const setProfileOpen = useCallback((open) => setProfileOpenKey(open ? locationKey : null), [locationKey]);

  const closeNavigationMenus = useCallback(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [setMobileOpen, setNotifOpen, setProfileOpen]);

  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [navSearch, setNavSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const mobileCloseRef = useRef(null);
  const drawerReturnFocusRef = useRef(null);

  const searchResults = useMemo(() => {
    const term = navSearch.trim().toLowerCase();
    if (!term) return [];
    return NAV_GROUPS.flatMap((group) => group.items)
      .filter((item) => item.label.toLowerCase().includes(term))
      .slice(0, 6);
  }, [navSearch]);

  const pageTitle = useMemo(() => {
    const matched = ROUTE_TITLES.find((entry) =>
      entry.path === '/workspace'
        ? location.pathname === '/workspace'
        : location.pathname.startsWith(entry.path),
    );
    return matched?.title ?? 'Dashboard';
  }, [location.pathname]);

  useEffect(() => {
    let current = true;
    adminApi
      .listNotifications({ limit: 5 })
      .then((data) => {
        if (current) {
          setUnreadCount(data.unreadCount);
          setRecentNotifications(data.items);
        }
      })
      .catch(() => {
        // Top-bar summary silently ignores transient failures
      });
    return () => {
      current = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const onOutsideClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, [setNotifOpen, setProfileOpen]);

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
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeNavigationMenus();
        setSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [closeNavigationMenus]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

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

  const renderSidebarContent = (isMobile) => (
    <div className="flex h-full flex-col bg-[#064E3B] text-emerald-50">
      {/* University Brand Header */}
      <div
        className={`flex items-center border-b border-[#043F30] bg-[#043F30]/35 px-4 py-4 ${
          !isMobile && collapsed ? 'justify-center' : 'justify-between gap-3'
        }`}
      >
        <Link to="/workspace" className="flex min-w-0 items-center gap-3 focus-visible:rounded-lg">
          <img
            src={universityLogo}
            alt="Injibara University"
            className="h-10 w-10 shrink-0 rounded-full bg-white p-0.5 object-contain"
          />
          {(isMobile || !collapsed) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">INU CampServe</p>
              <p className="truncate text-[11px] font-medium text-emerald-200/90">System Administration</p>
              <span className="mt-1.5 block h-0.5 w-8 rounded-full bg-[#EAB308]" aria-hidden="true" />
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            ref={mobileCloseRef}
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-emerald-100 transition-colors duration-150 hover:bg-[#075C43] hover:text-white motion-reduce:transition-none"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav aria-label="System Administrator navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {(isMobile || !collapsed) && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-200/70">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const showBadge = item.to === '/workspace/notifications' && unreadCount > 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={closeNavigationMenus}
                      title={!isMobile && collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200 ease-out motion-reduce:transition-none ${
                          !isMobile && collapsed ? 'justify-center' : 'justify-between gap-3'
                        } ${
                          isActive
                            ? 'relative bg-[#087A55] font-semibold text-white shadow-sm before:absolute before:left-0 before:h-5 before:w-1 before:rounded-r-full before:bg-[#EAB308]'
                            : 'text-emerald-50/90 hover:bg-[#075C43] hover:text-white'
                        }`
                      }
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                        {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
                      </span>
                      {showBadge && (isMobile || !collapsed) && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#0f233a]">
                          {unreadCount}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Sign Out Button */}
      <div className="border-t border-[#043F30] bg-[#043F30]/35 p-3">
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          title={!isMobile && collapsed ? 'Sign Out' : undefined}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-emerald-100 transition-colors duration-200 hover:bg-[#075C43] hover:text-white motion-reduce:transition-none ${
            !isMobile && collapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {(isMobile || !collapsed) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex min-h-screen bg-[#f4f7f6] text-[#0f233a]">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden shrink-0 transition-[width] duration-200 ease-out motion-reduce:transition-none lg:block ${
            collapsed ? 'w-[76px]' : 'w-[248px]'
          }`}
        >
          <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close navigation"
              className="animate-fade-in absolute inset-0 bg-[#10233F]/50"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 h-full w-[272px] max-w-[85vw] shadow-2xl">
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-30 border-b border-[#e0ebe5] bg-white/95 backdrop-blur">
            <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  className="rounded-lg border border-[#dce8e1] p-2 text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={toggleCollapsed}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="hidden rounded-lg border border-[#dce8e1] p-2 text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none lg:inline-flex"
                >
                  {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </button>

                <div className="min-w-0">
                  <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-[#5d7080] sm:flex">
                    <Link
                      to="/workspace"
                      aria-label="Administration dashboard"
                      className="rounded-md p-0.5 text-[#0b533b] transition-colors duration-150 hover:bg-[#eef6f1] motion-reduce:transition-none"
                    >
                      <Home className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <span>/</span>
                    <span>Injibara University</span>
                    <span>/</span>
                    <span>System Administration</span>
                    <span>/</span>
                    <span className="font-semibold text-[#0b533b]">{pageTitle}</span>
                  </nav>
                  <h1 className="truncate text-base font-bold text-[#0f233a] sm:text-lg">{pageTitle}</h1>
                </div>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3">
                {/* Quick page search */}
                <div ref={searchRef} className="relative hidden md:block">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7f92a3]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={navSearch}
                    onChange={(event) => {
                      setNavSearch(event.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setSearchOpen(false);
                    }}
                    placeholder="Search admin pages..."
                    aria-label="Search administrative pages"
                    className="h-10 w-44 rounded-xl border border-[#dce8e1] bg-[#f8fbf9] pl-9 pr-3 text-xs text-[#0f233a] outline-none transition-colors duration-150 focus:border-[#0b533b] focus:bg-white motion-reduce:transition-none lg:w-60"
                  />
                  {searchOpen && navSearch.trim() ? (
                    <div
                      role="listbox"
                      className="animate-fade-in absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-[#dce8e1] bg-white p-2 shadow-xl"
                    >
                      {searchResults.length === 0 ? (
                        <p className="px-3 py-2.5 text-xs text-[#5d7080]">No matching page.</p>
                      ) : (
                        searchResults.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              onClick={() => {
                                setNavSearch('');
                                setSearchOpen(false);
                              }}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0f233a] transition-colors duration-150 hover:bg-[#f1f8f4] motion-reduce:transition-none"
                            >
                              <Icon className="h-4 w-4 text-[#0b533b]" aria-hidden="true" />
                              {item.label}
                            </Link>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Notification Bell Dropdown */}
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={notifOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      setNotifOpen(!notifOpen);
                      setProfileOpen(false);
                    }}
                    aria-label="Notifications"
                    className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#dce8e1] bg-white text-[#0f233a] transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
                  >
                    <Bell className="h-[18px] w-[18px]" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0b533b] px-1 text-[10px] font-bold text-white">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div
                      role="menu"
                      className="animate-fade-in absolute right-0 mt-2 w-80 rounded-2xl border border-[#dce8e1] bg-white p-3 shadow-xl"
                    >
                      <div className="flex items-center justify-between border-b border-[#eaf1ed] pb-2.5">
                        <span className="text-sm font-bold text-[#0f233a]">Notifications</span>
                        <Link
                          to="/workspace/notifications"
                          onClick={closeNavigationMenus}
                          className="text-xs font-semibold text-[#0b533b] hover:underline"
                        >
                          View all
                        </Link>
                      </div>
                      <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                        {recentNotifications.length === 0 ? (
                          <p className="py-6 text-center text-xs text-[#5d7080]">
                            No notifications recorded for your account.
                          </p>
                        ) : (
                          recentNotifications.map((item) => (
                            <div
                              key={item.id}
                              className={`rounded-xl border p-2.5 text-xs ${
                                item.isRead
                                  ? 'border-slate-100 bg-slate-50/70'
                                  : 'border-emerald-200 bg-emerald-50/50'
                              }`}
                            >
                              <p className="font-semibold text-[#0f233a]">{item.title}</p>
                              <p className="mt-0.5 line-clamp-2 text-[#4f6272]">{item.message}</p>
                              <p className="mt-1 text-[10px] text-[#6d7f8e]">{formatDateTime(item.createdAt)}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Administrator Profile Menu */}
                <div ref={profileRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      setProfileOpen(!profileOpen);
                      setNotifOpen(false);
                    }}
                    className="flex items-center gap-2.5 rounded-xl border border-[#dce8e1] bg-white px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none"
                  >
                    <UserAvatar user={user} size="sm" shape="square" />
                    <div className="hidden min-w-0 sm:block">
                      <p className="max-w-[140px] truncate text-xs font-bold text-[#0f233a]">{formatDisplayName(user?.fullName)}</p>
                      <p className="text-[11px] font-medium text-[#0b533b]">System Admin</p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-[#5d7080] transition-transform duration-150 motion-reduce:transition-none ${
                        profileOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      className="animate-fade-in absolute right-0 mt-2 w-64 rounded-2xl border border-[#dce8e1] bg-white p-2 shadow-xl"
                    >
                      <div className="border-b border-[#eaf1ed] px-3 py-2.5">
                        <p className="truncate text-sm font-bold text-[#0f233a]">{formatDisplayName(user?.fullName)}</p>
                        <p className="truncate text-xs text-[#5d7080]">{user?.email}</p>
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#eef6f1] px-2.5 py-0.5 text-[11px] font-semibold text-[#0b533b]">
                          <ShieldCheck className="h-3 w-3" />
                          SYSTEM_ADMIN
                        </span>
                      </div>

                      <div className="mt-1.5 space-y-0.5">
                        <Link
                          role="menuitem"
                          to="/profile"
                          onClick={closeNavigationMenus}
                          className={ACCOUNT_MENU_ITEM_CLASS}
                        >
                          <UserRound className="h-4 w-4 text-[#0b533b]" />
                          My Profile
                        </Link>
                        <Link
                          role="menuitem"
                          to="/workspace/settings"
                          onClick={closeNavigationMenus}
                          className={ACCOUNT_MENU_ITEM_CLASS}
                        >
                          <Settings className="h-4 w-4 text-[#0b533b]" />
                          Account Settings
                        </Link>
                        {user && user.roles.length > 1 && (
                          <Link
                            role="menuitem"
                            to="/choose-role"
                            onClick={closeNavigationMenus}
                            className={ACCOUNT_MENU_ITEM_CLASS}
                          >
                            <Building2 className="h-4 w-4 text-[#0b533b]" />
                            Switch Workspace Role
                          </Link>
                        )}
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            closeNavigationMenus();
                            setLogoutOpen(true);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 transition-colors duration-150 hover:bg-red-50"
                        >
                          <LogOut className="h-4 w-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Page Body */}
          <main
            key={location.pathname}
            className="animate-fade-in mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8"
          >
            {location.pathname !== '/workspace' && <BackToWorkspaceButton className="mb-5" />}
            <Outlet />
          </main>

          {/* Subtle University Footer */}
          <footer className="border-t border-[#e0ebe5] bg-white px-4 py-3 text-xs text-[#5d7080] sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-1 sm:flex-row">
              <span>© 2026 Injibara University · INU CampServe Administration</span>
              <span>Role-verified session · Real-time PostgreSQL data</span>
            </div>
          </footer>
        </div>
      </div>

      {logoutOpen ? (
        <LogoutConfirmModal
          open={logoutOpen}
          busy={logoutBusy}
          onCancel={() => setLogoutOpen(false)}
          onConfirm={() => void handleSignOut()}
        />
      ) : null}
    </>
  );
}