import { cn } from '@/lib/utils';
import Waveline from '../motion/Waveline.jsx';

/**
 * Page title block. Left aligned, set large in the display face, with a waveline that draws itself
 * underneath. The eyebrow is plain sentence case: it says where you are, not what the page is.
 */
export default function MissionHeader({ eyebrow, title, description, badge, actions, children, className }) {
  return (
    <header className={cn('relative pb-1', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="mb-1 text-sm font-medium text-primary">{eyebrow}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="font-display text-[1.7rem] font-bold leading-[1.1] tracking-tight text-foreground sm:text-4xl">
              {title}
            </h1>
            {badge}
          </div>
          {description && <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">{description}</p>}
          {children}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <Waveline className="mt-4 h-3 max-w-[260px]" />
    </header>
  );
}
