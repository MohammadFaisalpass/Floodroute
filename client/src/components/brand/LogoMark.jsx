import { cn } from '@/lib/utils';

/** FloodRoute mark: a droplet standing in a waterline. The wave redraws on hover. */
export default function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('h-5 w-5', className)} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 3.5c3.6 4.6 6.2 7.7 6.2 11.1a6.2 6.2 0 0 1-12.4 0c0-3.4 2.6-6.5 6.2-11.1Z" />
      <path className="fr-logo-wave" d="M3.5 24c3-2.8 4.9 2.2 8 0s4.9 2.2 8 0 4.9 2.2 9 0" />
    </svg>
  );
}
