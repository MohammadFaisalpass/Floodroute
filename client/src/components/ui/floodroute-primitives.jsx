import { AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { CONFIDENCE_LABELS, DEPTH_META, formatAge, FRESHNESS_LABELS } from '../../lib/depth.js';

/** Live connection or sync state pill (works in both Dark & Light themes). */
export function StatusPill({ status = 'online', label, className }) {
  const styles = {
    online: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    realtime: 'border-primary/40 bg-primary/15 text-primary dark:text-primary',
    polling: 'border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-300',
    connecting: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
    offline: 'border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300',
  };
  const dotColors = {
    online: 'bg-emerald-500',
    realtime: 'bg-primary',
    polling: 'bg-sky-500',
    connecting: 'bg-amber-500',
    offline: 'bg-red-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles[status] ?? styles.online,
        className,
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', dotColors[status] ?? dotColors.online)} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/** Severity badge pairing colour with depth label. */
export function SeverityBadge({ depth = 'unknown', className }) {
  const meta = DEPTH_META[depth] ?? DEPTH_META.unknown;
  const tones = {
    ankle: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
    knee: 'border-orange-500/40 bg-orange-500/15 text-orange-800 dark:text-orange-300',
    waist: 'border-red-500/40 bg-red-500/15 text-red-800 dark:text-red-300',
    unknown: 'border-slate-500/40 bg-slate-500/15 text-slate-700 dark:text-slate-300',
  };

  return (
    <Badge variant="outline" className={cn('gap-1.5 font-semibold', tones[depth] ?? tones.unknown, className)}>
      <span
        className="inline-block h-2 w-2 rounded-full"
        style={{ backgroundColor: meta.color }}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </Badge>
  );
}

/** Report age & freshness label. */
export function FreshnessLabel({ freshness, ageMinutes, className }) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs text-muted-foreground', className)}>
      <Clock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>
        {FRESHNESS_LABELS[freshness] ?? freshness} ({formatAge(ageMinutes)})
      </span>
    </span>
  );
}

/** Confidence & verification state indicator. */
export function ConfidenceIndicator({ confidence = 'unverified', className }) {
  const isSupported = confidence === 'photo_supported' || confidence === 'high';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
        isSupported
          ? 'border-sky-500/35 bg-sky-500/15 text-sky-800 dark:text-primary'
          : 'border-border bg-secondary text-muted-foreground',
        className,
      )}
    >
      {isSupported ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      ) : (
        <ShieldAlert className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      )}
      <span>{CONFIDENCE_LABELS[confidence] ?? confidence}</span>
    </span>
  );
}

/** Toggleable layer pill for map controls. */
export function LayerToggle({ active, onClick, icon: Icon, label, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors',
        active
          ? 'border-primary bg-primary/15 text-primary'
          : 'border-border bg-card/95 text-muted-foreground hover:bg-secondary hover:text-foreground',
        className,
      )}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}

/** Removable or toggleable filter chip. */
export function FilterChip({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Mission-Control Intelligence Card wrapper. */
export function IntelligenceCard({ title, subtitle, action, children, className }) {
  return (
    <Card className={cn('shadow-sm', className)}>
      {(title || action) && (
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
          <div>
            {title && <CardTitle className="text-base font-semibold">{title}</CardTitle>}
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </CardHeader>
      )}
      <CardContent className="pt-2">{children}</CardContent>
    </Card>
  );
}

/** Consistent empty state card. */
export function EmptyState({ title, description, action, className }) {
  return (
    <div role="status" className={cn('rounded-xl border border-dashed border-border bg-card p-5 text-sm', className)}>
      <p className="font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Consistent recoverable error state card. */
export function ErrorState({ title = 'Something went wrong', message, onRetry, className }) {
  return (
    <div role="alert" className={cn('rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-200', className)}>
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
        <div className="flex-1">
          <p className="font-bold">{title}</p>
          {message && <p className="mt-0.5 opacity-90">{message}</p>}
          {onRetry && (
            <Button type="button" variant="destructive" size="sm" onClick={onRetry} className="mt-2.5">
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Global offline banner when navigator.onLine is false. */
export function OfflineBanner({ offline }) {
  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>You appear to be offline. Live map updates and route lookups are paused until connectivity returns.</span>
    </div>
  );
}
