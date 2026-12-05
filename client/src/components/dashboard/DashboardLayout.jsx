import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Droplets, House, LayoutDashboard, LifeBuoy, Map as MapIcon, Menu, Plus, Route as RouteIcon, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Toaster } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/map', label: 'Live map', icon: MapIcon },
  { to: '/report', label: 'Report', icon: Plus },
  { to: '/routes', label: 'Routes', icon: RouteIcon },
  { to: '/places', label: 'Places', icon: LifeBuoy },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
  { to: '/', label: 'Home', icon: House, end: true },
];

function Brand({ rail }) {
  return (
    <Link
      to="/dashboard"
      className={cn('flex items-center gap-3 px-4 py-5 text-white', rail && 'justify-center px-0 lg:justify-start lg:px-4')}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-white">
        <Droplets className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className={cn('text-lg font-bold tracking-tight', rail && 'hidden lg:inline')}>FloodRoute</span>
    </Link>
  );
}

function NavList({ rail }) {
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1 px-3">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          title={label}
          className={({ isActive }) =>
            cn(
              'relative flex items-center gap-3 rounded-md px-3 py-2.5 font-bold text-navy-ink hover:bg-white/10 hover:text-white',
              isActive && 'bg-white/15 text-white',
              rail && 'justify-center px-0 lg:justify-start lg:px-3',
            )
          }
        >
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className={cn(rail && 'sr-only lg:not-sr-only')}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * Shell for the dashboard routes: a dark navy sidebar on desktop, an icon rail on tablet and a slide-out
 * drawer on mobile. The rest of the app keeps its own Layout and Navbar.
 */
export default function DashboardLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-bold"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col bg-navy md:flex lg:w-60">
        <Brand rail />
        <NavList rail />
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-0 bg-navy p-0 [&>button]:text-white">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages of FloodRoute</SheetDescription>
          <Brand />
          <NavList />
        </SheetContent>
      </Sheet>

      <div className="md:pl-[72px] lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-white px-3 sm:px-6">
          <Button variant="outline" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
          <span className="font-bold md:hidden">FloodRoute</span>
          <Button asChild className="ml-auto">
            <Link to="/report">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Report flooding
            </Link>
          </Button>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1500px] px-3 py-5 sm:px-6 sm:py-6">
          <Outlet />
        </main>

        <footer className="border-t bg-white">
          <p className="px-3 py-4 text-sm text-ink/80 sm:px-6">
            FloodRoute shows reported conditions only and does not guarantee a safe route. In an emergency,
            contact your local emergency services.
          </p>
        </footer>
      </div>
      <Toaster position="top-right" richColors />
    </div>
  );
}
