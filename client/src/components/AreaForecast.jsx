import { useEffect, useState } from 'react';
import { CloudRain, Eye, Info, Pause, Play, Waves } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const LEVEL_META = {
  insufficient_data: {
    label: 'Insufficient data',
    badgeClass: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
  },
  low: {
    label: 'Low contextual warning',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  moderate: {
    label: 'Moderate contextual warning',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  elevated: {
    label: 'Elevated contextual warning',
    badgeClass: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  },
  high: {
    label: 'High contextual warning',
    badgeClass: 'border-red-500/40 bg-red-500/15 text-red-300',
  },
};

function formatTime(iso) {
  if (!iso) return 'Unavailable';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unavailable';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Renders a numeric reading, or an en dash when the API did not send one. */
function formatReading(value) {
  return value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? '–' : String(value);
}

export default function AreaForecast({ forecast, loading = false, error = '' }) {
  const [playIndex, setPlayIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  // `weather.available` can be true while `hourly` is missing or malformed (partial upstream response).
  const rawHourly = forecast?.weather?.available ? forecast.weather.hourly : null;
  const hourly = Array.isArray(rawHourly) ? rawHourly.filter(Boolean).slice(0, 12) : [];

  useEffect(() => {
    setPlayIndex(0);
    setPlaying(false);
  }, [forecast?.area?.key]);

  useEffect(() => {
    if (!playing || hourly.length <= 1) return undefined;
    const timer = setInterval(() => {
      setPlayIndex((i) => (i + 1) % hourly.length);
    }, 1100);
    return () => clearInterval(timer);
  }, [playing, hourly.length]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-4">
          <p role="status" className="text-sm text-muted-foreground">
            Loading area rainfall and marine context…
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-4">
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!forecast) return null;

  const { area, weather, marine, prediction } = forecast;
  const level = LEVEL_META[prediction?.level] ?? LEVEL_META.insufficient_data;
  const observed = prediction?.observed_summary ?? { active_reports: 0, severe_reports: 0 };
  const activeHour = hourly[playIndex] ?? null;

  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Area context: {area?.name ?? 'Selected area'}
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Confidence: <span className="font-semibold capitalize text-foreground">{prediction?.confidence ?? 'low'}</span> · Model{' '}
              {prediction?.model_version ?? 'rules-v1.0.0'}
            </p>
          </div>
          <Badge variant="outline" className={level.badgeClass}>
            {level.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 pt-2 text-sm">
        {/* Observed vs. Predicted separation */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-secondary/50 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <Eye className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Observed waterlogging
            </p>
            <p className="mt-1 font-semibold text-foreground">
              {observed.active_reports > 0
                ? `${observed.active_reports} active report${observed.active_reports === 1 ? '' : 's'} (${observed.severe_reports} knee/waist deep)`
                : 'No active community reports'}
            </p>
            {observed.latest_observed_at && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Latest observed: {formatTime(observed.latest_observed_at)}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-primary/40 bg-primary/10 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
              Predicted rainfall context
            </p>
            {weather?.available ? (
              <>
                <p className="mt-1 font-semibold text-foreground">
                  {formatReading(weather.summary?.next_3h_mm)} mm (next 3 h) · {formatReading(weather.summary?.next_6h_mm)} mm (next 6 h)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Source: {weather.source} · Fetched {formatTime(weather.fetched_at)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Valid: {formatTime(weather.valid_from)} – {formatTime(weather.valid_until)}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                {weather?.error || 'Rainfall forecast is currently unavailable.'}
              </p>
            )}
          </div>
        </div>

        {/* Interactive hourly rainfall timeline playback */}
        {hourly.length > 0 && (
          <div className="rounded-lg border border-border bg-secondary/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Forecast timeline:{' '}
                {activeHour && (
                  <span className="text-primary">
                    {new Date(activeHour.valid_for).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} —{' '}
                    {formatReading(activeHour.precipitation_mm)} mm
                    {activeHour.probability_pct !== null && activeHour.probability_pct !== undefined
                      ? ` (${activeHour.probability_pct}% prob.)`
                      : ''}
                  </span>
                )}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause className="mr-1 h-3 w-3" /> : <Play className="mr-1 h-3 w-3" />}
                {playing ? 'Pause' : 'Play'}
              </Button>
            </div>
            <input
              type="range"
              min={0}
              max={hourly.length - 1}
              value={playIndex}
              onChange={(e) => {
                setPlaying(false);
                setPlayIndex(Number(e.target.value));
              }}
              aria-label="Forecast hour scrubber"
              className="mt-2 w-full accent-cyan-400"
            />
          </div>
        )}

        {/* Coastal marine / tide context */}
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Waves className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            Coastal sea-level / tide context (contextual only)
          </p>
          {marine?.available ? (
            <>
              <p className="mt-1 text-sm font-medium text-foreground">
                Current: {formatReading(marine.summary?.current_sea_level_m)} m · Peak (24 h): {formatReading(marine.summary?.peak_sea_level_m)} m
                {marine.summary?.elevated_coastal_tide ? ' (elevated tide window)' : ''}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Source: {marine.source} · Fetched {formatTime(marine.fetched_at)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              {marine?.error || 'Marine sea-level context is unavailable for this location.'}
            </p>
          )}
          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {marine?.disclaimer ||
                'Coastal sea-level height is regional marine context only and does not measure or predict street-level water depth.'}
            </span>
          </p>
        </div>

        {Array.isArray(prediction?.explanation) && prediction.explanation.length > 0 && (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {prediction.explanation.map((reason, idx) => (
              <li key={idx}>• {reason}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
