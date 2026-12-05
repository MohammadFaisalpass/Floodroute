import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-bold"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:py-12">
        <Outlet />
      </main>

      <footer className="border-t border-silt bg-white">
        <p className="mx-auto max-w-6xl px-4 py-4 text-sm text-ink/80">
          FloodRoute shows reported conditions only and does not guarantee a safe route. In an emergency,
          contact your local emergency services.
        </p>
      </footer>
    </div>
  );
}
