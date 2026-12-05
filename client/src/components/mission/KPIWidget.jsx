import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import AnimatedCounter from '../dashboard/AnimatedCounter.jsx';

/**
 * Compact KPI tile. The number is set in the display face and counts up the first time it appears.
 * `accentClass` colours the thin waterline along the top edge.
 */
export default function KPIWidget({
  label,
  value,
  decimals = 0,
  suffix = '',
  subtitle,
  icon: Icon,
  iconClass = 'text-primary',
  valueClass = 'text-foreground',
  accentClass = 'before:bg-primary/50',
  rawText,
  className,
}) {
  return (
    <Card
      className={cn(
        'fr-card-interactive relative gap-0 overflow-hidden p-4',
        'before:absolute before:inset-x-0 before:top-0 before:h-[3px]',
        accentClass,
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
        <span className="truncate">{label}</span>
        {Icon && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary">
            <Icon className={cn('h-4 w-4', iconClass)} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={cn('mt-3 font-display text-4xl font-bold leading-none tabular-nums tracking-tight', valueClass)}>
        {rawText !== undefined ? rawText : <AnimatedCounter value={value} decimals={decimals} suffix={suffix} />}
      </p>
      {subtitle && <p className="mt-2 truncate text-xs text-muted-foreground">{subtitle}</p>}
    </Card>
  );
}
