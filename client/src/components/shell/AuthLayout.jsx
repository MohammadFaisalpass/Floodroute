import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '../../context/ThemeContext.jsx';
import LogoMark from '../brand/LogoMark.jsx';
import WaterScene from '../motion/WaterScene.jsx';

const MARKERS = [
  { depth: 'ankle', left: '22%', size: 34 },
  { depth: 'knee', left: '48%', size: 34 },
  { depth: 'waist', left: '74%', size: 34 },
];

/** Split screen for log in / sign up: a calm water scene on one side, the form on the other. */
export default function AuthLayout() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[1.05fr_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:font-bold focus:text-primary"
      >
        Skip to main content
      </a>

      <WaterScene level={0.55} markers={MARKERS} className="hidden border-r border-border lg:flex lg:flex-col" innerClassName="flex flex-1 flex-col justify-between p-10">
        <Link to="/" className="group flex w-fit items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[var(--fr-accent)] to-[var(--fr-accent-strong)] text-[#031a18] shadow-[0_8px_20px_-8px_var(--fr-accent)] transition-transform duration-300 group-hover:-rotate-6">
            <LogoMark className="h-6 w-6" />
          </span>
          <span className="font-display text-2xl font-bold tracking-tight text-foreground">FloodRoute</span>
        </Link>
        <div>
          <p className="max-w-[16ch] font-display text-5xl font-extrabold leading-[1.04] tracking-[-0.03em] text-foreground xl:text-6xl">
            Know the road before you set out.
          </p>
          <p className="mt-4 max-w-[40ch] text-base leading-relaxed text-foreground/75">
            Log in to report flooding near you and confirm what others have seen.
          </p>
        </div>
        <p className="max-w-sm text-sm text-white/85">
          FloodRoute shows reported conditions only. It does not guarantee that any road or route is safe.
        </p>
      </WaterScene>

      <div className="flex flex-col bg-background">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold text-foreground lg:hidden">
            <LogoMark className="h-5 w-5 text-primary" />
            FloodRoute
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </Button>
            <Link to="/map" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Public map
            </Link>
          </div>
        </div>
        <main id="main" tabIndex={-1} className="fr-enter mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
