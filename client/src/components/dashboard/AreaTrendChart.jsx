import { useMemo, useState } from 'react';
import { BarChart3, CloudRain } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DEPTH_META, DEPTH_ORDER, isLiveStatus } from '@/lib/depth.js';

/**
 * Interactive SVG analytics charts backed by real viewport report data and Open-Meteo hourly forecast.
 */
export default function AreaTrendChart({ reports = [], forecast }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const depthData = useMemo(() => {
    const active = reports.filter((r) => isLiveStatus(r.status));
    const total = active.length;
    const items = DEPTH_ORDER.map((d) => ({
      key: d,
      label: DEPTH_META[d].label,
      color: DEPTH_META[d].color,
      count: active.filter((r) => r.depth_category === d).length,
    }));
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    const segments = items.map((item) => {
      const fraction = total > 0 ? item.count / total : 0;
      const dash = fraction * circumference;
      const seg = { ...item, dash, offset, pct: Math.round(fraction * 100) };
      offset += dash;
      return seg;
    });
    return { total, radius, circumference, segments };
  }, [reports]);

  const hourly = useMemo(() => {
    const hrs = forecast?.weather?.available ? forecast.weather.hourly.slice(0, 12) : [];
    const maxMm = Math.max(1, ...hrs.map((h) => h.precipitation_mm));
    const width = 320;
    const height = 104;
    const padX = 8;
    const padY = 10;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const points = hrs.map((h, i) => {
      const x = hrs.length > 1 ? padX + (i / (hrs.length - 1)) * innerW : width / 2;
      const y = padY + innerH - (h.precipitation_mm / maxMm) * innerH;
      return {
        x,
        y,
        time: new Date(h.valid_for).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mm: h.precipitation_mm,
        prob: h.probability_pct,
      };
    });

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
        : '';

    return { width, height, points, linePath, areaPath };
  }, [forecast]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
            Active severity breakdown
          </CardTitle>
          <CardDescription className="text-xs">Live count of active reports by water depth</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-5 pt-2">
          <div className="relative grid h-24 w-24 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r={depthData.radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="11"
                className="text-secondary"
              />
              {depthData.segments.map((seg) =>
                seg.dash > 0 ? (
                  <circle
                    key={seg.key}
                    cx="50"
                    cy="50"
                    r={depthData.radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="11"
                    strokeDasharray={`${seg.dash} ${depthData.circumference}`}
                    strokeDashoffset={-seg.offset}
                    strokeLinecap="butt"
                    className="transition-[stroke-dasharray,stroke-dashoffset] duration-500"
                  />
                ) : null,
              )}
            </svg>
            <div className="absolute text-center">
              <span className="block text-lg font-bold leading-none tabular-nums text-foreground">
                {depthData.total}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                active
              </span>
            </div>
          </div>

          <div className="min-w-[160px] flex-1 space-y-2">
            {depthData.segments.map((seg) => (
              <div key={seg.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} aria-hidden="true" />
                    {seg.label}
                  </span>
                  <span className="font-bold tabular-nums text-muted-foreground">
                    {seg.count} ({seg.pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <CloudRain className="h-4 w-4 text-primary" aria-hidden="true" />
            Hourly rainfall forecast (next 12 h)
          </CardTitle>
          <CardDescription className="text-xs">
            {forecast?.weather?.available
              ? `Source: ${forecast.weather.source} · Contextual forecast (not street depth)`
              : 'Hourly forecast unavailable'}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {hourly.points.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
              No hourly rainfall data available for this area right now.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="relative rounded-lg border border-border bg-secondary/40 p-2">
                <svg
                  viewBox={`0 0 ${hourly.width} ${hourly.height}`}
                  className="h-28 w-full overflow-visible"
                  role="img"
                  aria-label="12-hour rainfall forecast curve"
                >
                  <defs>
                    <linearGradient id="fr-rain-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {hourly.areaPath && <path d={hourly.areaPath} fill="url(#fr-rain-fill)" />}
                  {hourly.linePath && (
                    <path
                      d={hourly.linePath}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {hourly.points.map((p, i) => (
                    <g key={p.time}>
                      {hoveredIdx === i && (
                        <line
                          x1={p.x}
                          y1={6}
                          x2={p.x}
                          y2={hourly.height - 6}
                          stroke="#38bdf8"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={hoveredIdx === i ? 4.5 : 2.8}
                        fill={hoveredIdx === i ? '#22d3ee' : '#0ea5e9'}
                        stroke="#ffffff"
                        strokeWidth="1.2"
                        className="cursor-pointer transition-all duration-150"
                        tabIndex={0}
                        aria-label={`${p.time}: ${p.mm} mm forecast`}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onFocus={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      />
                    </g>
                  ))}
                </svg>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{hourly.points[0]?.time}</span>
                <span className="font-medium text-foreground">
                  {hoveredIdx !== null && hourly.points[hoveredIdx]
                    ? `${hourly.points[hoveredIdx].time}: ${hourly.points[hoveredIdx].mm} mm (${hourly.points[hoveredIdx].prob ?? '—'}% prob.)`
                    : 'Hover or focus a point to inspect hourly mm'}
                </span>
                <span>{hourly.points[hourly.points.length - 1]?.time}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
