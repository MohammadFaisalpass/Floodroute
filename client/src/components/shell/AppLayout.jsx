import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, ChevronLeft, ChevronRight, House, LayoutDashboard, LifeBuoy, LogIn, LogOut,
  Map as MapIcon, Menu, Moon, Route as RouteIcon, ShieldCheck, SquarePen, Sun, User, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { OfflineBanner, StatusPill } from '@/components/ui/floodroute-primitives';
import { cn } from '@/lib/utils';
import { useOptionalAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import LocationSearch from '../map/LocationSearch.jsx';
import LogoMark from '../brand/LogoMark.jsx';
import RouteTide from '../motion/RouteTide.jsx';

const NAV_GROUPS = [
  {
    group: 'Explore',
    items: [
      { to: '/', label: 'Home', icon: House, end: true },
      { to: '/map', label: 'Live map', icon: MapIcon },
      { to: '/routes', label: 'Compare routes', icon: RouteIcon },
    ],
  },
  {
    group: 'Act',
    items: [
      { to: '/report', label: 'Report flooding', icon: SquarePen },
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/places', label: 'Places', icon: LifeBuoy },
    ],
  },
  {
    group: 'Manage',
    items: [
      { to: '/admin', label: 'Admin', icon: ShieldCheck },
    ],
  },
];

const MOBILE_DOCK = [
  { to: '/map', label: 'Map', icon: MapIcon },
  { to: '/routes', label: 'Routes', icon: RouteIcon },
  { to: '/report', label: 'Report', icon: SquarePen },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/places', label: 'Places', icon: LifeBuoy },
];

const FULL_BLEED_ROUTES = new Set(['/map', '/routes']);

/**
 * App shell:
 * - Full-bleed edge-to-edge viewport mode for /map and /routes
 * - Collapsible left rail with a marker that slides to the current page
 * - Top bar with place search, theme switch (circular reveal) and a tide line that sweeps on navigation
 * - Bottom dock on phones
 */
export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const { theme, toggleTheme } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const navRef = useRef(null);
  const [marker, setMarker] = useState({ y: 0, h: 40, visible: false });

  const isFullBleed = FULL_BLEED_ROUTES.has(pathname);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    setOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  // Slide the rail marker under whichever link is the current page.
  useLayoutEffect(() => {
    const wrap = navRef.current;
    if (!wrap) return undefined;
    const place = () => {
      const active = wrap.querySelector('[aria-current="page"]');
      if (!active) {
        setMarker((m) => (m.visible ? { ...m, visible: false } : m));
        return;
      }
      const li = active.closest('li') ?? active;
      setMarker({ y: li.offsetTop, h: li.offsetHeight, visible: true });
    };
    place();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(place);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [pathname, collapsed, open]);

  useEffect(() => {
    if (!open && !notifOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, notifOpen]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await auth.signOut();
      navigate('/', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  function handleGlobalPlaceSelect(place) {
    if (!place) return;
    setGlobalQuery(place.label || place.name || '');
    const params = new URLSearchParams({
      lat: String(place.lat),
      lng: String(place.lng),
      zoom: '14',
      label: place.name || place.label || 'Selected place',
    });
    navigate(`/map?${params.toString()}`);
  }

  const user = auth?.user ?? null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:font-bold focus:text-primary"
      >
        Skip to main content
      </a>

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex-col border-r border-[var(--fr-rail-border)] bg-navy text-[var(--fr-rail-text)] transition-[width] duration-300',
          open ? 'flex w-72 shadow-2xl' : 'hidden md:flex',
          collapsed ? 'md:w-[72px]' : 'md:w-[72px] lg:w-60',
        )}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="FloodRoute home" className="group flex items-center gap-3 text-white">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--fr-accent)] to-[var(--fr-accent-strong)] text-[#031a18] shadow-[0_8px_20px_-8px_var(--fr-accent)] transition-transform duration-300 group-hover:-rotate-6">
              <LogoMark className="h-6 w-6" />
            </span>
            <span className={cn(collapsed ? 'hidden' : 'md:hidden lg:block')}>
              <span className="block font-display text-lg font-bold leading-none tracking-tight text-white">FloodRoute</span>
              <span className="mt-1 block text-[11px] leading-none text-[var(--fr-rail-text)]">Flood reports</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-[var(--fr-rail-text)] transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav id="primary-nav" aria-label="Primary" className="flex flex-1 flex-col justify-between overflow-y-auto px-3 pb-4">
          <div ref={navRef} className="relative">
            <span
              aria-hidden="true"
              className="fr-rail-marker"
              style={{ '--marker-y': `${marker.y}px`, '--marker-h': `${marker.h}px`, opacity: marker.visible ? 1 : 0 }}
            />
            {NAV_GROUPS.map(({ group, items }, gi) => (
              <div key={group} className={cn(gi > 0 && 'mt-3 border-t border-[var(--fr-rail-border)] pt-3')}>
                <p className="sr-only">{group}</p>
                <ul className="space-y-0.5">
                  {items.map(({ to, label, icon: Icon, end }) => (
                    <li key={to}>
                      <NavLink
                        to={to}
                        end={end}
                        title={label}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex w-full items-center gap-3 rounded-[0.6rem] px-3 py-2.5 text-[15px] font-medium transition-colors duration-200',
                            'hover:text-white',
                            collapsed ? 'justify-center' : 'md:justify-center lg:justify-start',
                            isActive ? 'text-white' : 'text-[var(--fr-rail-text)]',
                          )
                        }
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0 transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
                        <span className={cn(collapsed ? 'sr-only' : 'md:sr-only lg:not-sr-only')}>{label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-[var(--fr-rail-border)] pt-3">
            {user ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handleLogout}
                disabled={signingOut}
                title="Log out"
                className={cn(
                  'flex h-auto w-full items-center gap-3 rounded-[0.6rem] px-3 py-2.5 text-[15px] font-medium text-[var(--fr-rail-text)] hover:bg-white/10 hover:text-white',
                  collapsed ? 'justify-center' : 'md:justify-center lg:justify-start',
                )}
              >
                <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className={cn(collapsed ? 'sr-only' : 'md:sr-only lg:not-sr-only')}>
                  {signingOut ? 'Logging out…' : 'Log out'}
                </span>
              </Button>
            ) : (
              <Link
                to="/login"
                title="Log in"
                className={cn(
                  'flex w-full items-center gap-3 rounded-[0.6rem] px-3 py-2.5 text-[15px] font-medium text-[var(--fr-rail-text)] transition-colors hover:bg-white/10 hover:text-white',
                  collapsed ? 'justify-center' : 'md:justify-center lg:justify-start',
                )}
              >
                <LogIn className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className={cn(collapsed ? 'sr-only' : 'md:sr-only lg:not-sr-only')}>Log in</span>
              </Link>
            )}
          </div>
        </nav>
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[1px] md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-300',
          collapsed ? 'md:pl-[72px]' : 'md:pl-[72px] lg:pl-60',
        )}
      >
        <header className="fr-glass sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border px-3 sm:px-5">
          <RouteTide />
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 text-foreground md:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="primary-nav"
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>

            <div className="hidden w-60 sm:block lg:w-72">
              <LocationSearch
                value={globalQuery}
                onChangeText={setGlobalQuery}
                onSelect={handleGlobalPlaceSelect}
                placeholder="Search Bangladesh (Agrabad, Dhaka, Sylhet…)"
                ariaLabel="Global Bangladesh location search"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusPill
              status={offline ? 'offline' : 'online'}
              label={offline ? 'Offline' : 'System Online'}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400 transition-transform duration-500 hover:rotate-90" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </Button>

            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative h-8 w-8 text-muted-foreground hover:text-foreground"
                aria-label="System notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((v) => !v)}
              >
                <Bell className="h-4 w-4" />
                {!offline && (
                  <span className="fr-live-dot absolute right-1.5 top-1.5 !h-1.5 !w-1.5" aria-hidden="true" />
                )}
              </Button>
              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="fr-glass fr-panel-enter absolute right-0 mt-2 w-80 rounded-xl border border-border p-3.5 text-xs text-popover-foreground shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <p className="font-display font-bold text-foreground">Good to know</p>
                    <StatusPill status={offline ? 'offline' : 'online'} label={offline ? 'Offline' : 'Live'} />
                  </div>
                  <ul className="mt-2.5 space-y-2 text-muted-foreground">
                    <li>• The map covers all of Bangladesh. Search any place to jump there.</li>
                    <li>• A report stays live for 3 hours after someone sees the water.</li>
                    <li>• Route scores and rain forecasts are estimates, not a promise a road is safe.</li>
                  </ul>
                  <div className="mt-3 flex gap-2 border-t border-border pt-2.5">
                    <Link
                      to="/dashboard"
                      onClick={() => setNotifOpen(false)}
                      className="font-semibold text-primary hover:underline"
                    >
                      Open Dashboard
                    </Link>
                    <span className="text-border">|</span>
                    <Link
                      to="/map"
                      onClick={() => setNotifOpen(false)}
                      className="font-semibold text-primary hover:underline"
                    >
                      Live Map
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {user ? (
              <span className="hidden items-center gap-1.5 rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-xs text-foreground sm:inline-flex">
                <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.email}</span>
              </span>
            ) : (
              <Link
                to="/login"
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-[0_6px_16px_-8px_var(--fr-accent)] transition-all duration-200 hover:-translate-y-px hover:shadow-[0_10px_20px_-8px_var(--fr-accent)] active:translate-y-0"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        <OfflineBanner offline={offline} />

        <main
          id="main"
          tabIndex={-1}
          className={
            isFullBleed
              ? 'relative w-full flex-1 pb-14 md:pb-0'
              : 'mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 pb-20 sm:px-6 md:pb-6'
          }
        >
          {isFullBleed ? <Outlet /> : <div key={pathname} className="fr-enter"><Outlet /></div>}
        </main>

        {!isFullBleed && (
          <footer className="border-t border-border bg-card px-4 py-3 pb-20 text-xs text-muted-foreground sm:px-6 md:pb-3">
            <p className="mx-auto max-w-[1600px]">
              FloodRoute shows community-reported conditions and contextual forecasts only. It never guarantees a road is
              safe or dry, and does not contact emergency services.
            </p>
          </footer>
        )}
      </div>

      {/* Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile quick navigation"
        className="fr-glass fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border px-1 py-1.5 md:hidden"
      >
        {MOBILE_DOCK.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium transition-all duration-200 active:scale-90',
                isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <Toaster />
    </div>
  );
}
