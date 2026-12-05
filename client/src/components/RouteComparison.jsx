import { AlertTriangle, CheckCircle2, Clock, Info, MapPin, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatAge } from '../lib/depth.js';

export const RISK_BAND_META = {
  no_recent_reports: {
    label: 'No recent reports',
    badgeClass: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
    strokeColor: '#64748b',
  },
  low_reported_risk: {
    label: 'Lower reported risk',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    strokeColor: '#10b981',
  },
  moderate_reported_risk: {
    label: 'Moderate reported risk',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    strokeColor: '#f59e0b',
  },
  high_reported_risk: {
    label: 'High reported risk',
    badgeClass: 'border-red-500/40 bg-red-500/15 text-red-300',
    strokeColor: '#ef4444',
  },
};

const CONFIDENCE_TEXT = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
};

const COVERAGE_TEXT = {
  none: 'No report coverage',
  limited: 'Limited data coverage',
  moderate: 'Moderate data coverage',
  good: 'Good data coverage',
};

function formatDistance(meters) {
  const km = (Number(meters) || 0) / 1000;
  return `${km.toFixed(km >= 10 ? 1 : 2)} km`;
}

function formatDuration(seconds) {
  const mins = Math.max(1, Math.round((Number(seconds) || 0) / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${h} h ${rem} min` : `${h} h`;
}

function formatLastReport(isoTime) {
  if (!isoTime) return 'None along route';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(isoTime).getTime()) / 60_000));
  return `${formatAge(diffMin)} (${new Date(isoTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
}

export default function RouteComparison({
  alternatives = [],
  selectedId,
  onSelect,
  modeInfo,
  loading = false,
}) {
  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading route alternatives">
        <div className="h-28 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-28 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    );
  }

  if (alternatives.length === 0) {
    return (
      <Card>
        <CardContent className="p-5 text-sm text-muted-foreground">
          Pick an origin and destination on the map (or search above) to compare route alternatives and reported flood exposure.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3" role="radiogroup" aria-label="Route alternatives">
      {alternatives.map((route) => {
        const isSelected = route.id === selectedId;
        const band = RISK_BAND_META[route.risk_band] ?? RISK_BAND_META.no_recent_reports;

        return (
          <button
            key={route.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect?.(route.id)}
            className={`w-full rounded-xl border text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isSelected
                ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                : 'border-border bg-card hover:border-primary/40'
            }`}
          >
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      Route {route.rank}: {route.summary || `Alternative ${route.rank}`}
                    </span>
                    {route.rank === 1 && (
                      <Badge variant="outline" className="border-primary/40 bg-primary/15 text-primary">
                        Lowest reported risk
                      </Badge>
                    )}
                    {modeInfo?.experimental && (
                      <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-300">
                        Experimental ({modeInfo.label})
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{formatDistance(route.distance_m)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {formatDuration(route.duration_s)} ETA
                    </span>
                    <span>Risk score: {route.risk_score}/100</span>
                  </p>
                </div>

                <Badge variant="outline" className={band.badgeClass}>
                  {band.label}
                </Badge>
              </div>

              <dl className="grid grid-cols-1 gap-2 rounded-lg bg-secondary/60 p-2.5 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground">Confidence &amp; coverage</dt>
                  <dd className="font-semibold text-foreground">
                    {CONFIDENCE_TEXT[route.confidence] ?? 'Low confidence'} ·{' '}
                    {COVERAGE_TEXT[route.data_coverage] ?? 'Limited coverage'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Reported hazards</dt>
                  <dd className="inline-flex items-center gap-1 font-semibold text-foreground">
                    {route.hazard_count > 0 ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    )}
                    {route.hazard_count} {route.hazard_count === 1 ? 'hazard' : 'hazards'}
                    {route.cleared_count > 0 ? ` (${route.cleared_count} cleared)` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Last report time</dt>
                  <dd className="font-semibold text-foreground">{formatLastReport(route.last_report_time)}</dd>
                </div>
              </dl>

              {route.comparison_note && (
                <p className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/10 p-2.5 text-xs text-primary">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{route.comparison_note}</span>
                </p>
              )}

              {Array.isArray(route.reasons) && route.reasons.length > 0 && (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {route.reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}

              {route.risk_band === 'no_recent_reports' && (
                <p className="flex items-start gap-1.5 text-xs text-amber-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>No recent reports does not guarantee this route is dry or safe.</span>
                </p>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
