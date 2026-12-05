import { cn } from '@/lib/utils';
import Waveline from '../motion/Waveline.jsx';

/** Title band for simple pages (404, placeholders). Same look as MissionHeader. */
export default function PageHeader({ title, description, actions, children, className }) {
  return (
    <header className={cn('relative pb-1', className)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">{title}</h1>
          {description && <p className="mt-2 max-w-[62ch] text-base leading-relaxed text-muted-foreground">{description}</p>}
          {children}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <Waveline className="mt-4 h-3 max-w-[260px]" />
    </header>
  );
}
