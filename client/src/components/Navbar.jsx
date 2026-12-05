import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/map', label: 'Map' },
  { to: '/report', label: 'Report' },
  { to: '/routes', label: 'Routes' },
  { to: '/places', label: 'Places' },
  { to: '/login', label: 'Login' },
  { to: '/admin', label: 'Admin' },
];

const linkClass = ({ isActive }) =>
  [
    'block rounded-md px-3 py-2 font-bold',
    isActive ? 'bg-white text-ink' : 'text-white hover:bg-white/15',
  ].join(' ');

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="text-xl font-bold tracking-tight">
          FloodRoute
        </Link>

        <button
          type="button"
          className="rounded-md border border-white/50 px-3 py-2 font-bold md:hidden"
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Close menu' : 'Menu'}
        </button>

        <nav
          id="primary-nav"
          aria-label="Primary"
          className={`${open ? 'block' : 'hidden'} w-full md:block md:w-auto`}
        >
          <ul className="flex flex-col gap-1 md:flex-row md:items-center">
            {links.map(({ to, label, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={linkClass}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
