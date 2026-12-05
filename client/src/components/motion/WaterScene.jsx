import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { buildMarkerSvg } from '../../lib/markerSvg.js';
import { DEPTH_META } from '../../lib/depth.js';

// 4 repeats of a 300-unit period across a 1200-unit viewBox. The SVG is 200% wide and slides by -50%,
// which is exactly two periods, so the loop has no visible seam.
const WAVE_TOP = 'M0 34 q75 -30 150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0';
const WAVE_D = 'M0 34 q75 -30 150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 t150 0 V80 H0 Z';

function seeded(n) {
  // Tiny deterministic generator so rain and ripples are stable between renders and in tests.
  let x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/**
 * The home hero's water surface. `level` (0..1) lifts the whole waterline, so the scene can show
 * how much rain is forecast. Rain falls through the sky, ripples bloom on the surface,
 * and the depth markers bob on top of it.
 */
export default function WaterScene({ level = 0.5, markers = [], className, innerClassName, children }) {
  const clamped = Math.min(1, Math.max(0.1, level));

  const drops = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        left: `${(seeded(i + 1) * 100).toFixed(1)}%`,
        delay: `${(seeded(i + 40) * 2.4).toFixed(2)}s`,
        dur: `${(1.1 + seeded(i + 80) * 0.9).toFixed(2)}s`,
        scale: 0.6 + seeded(i + 120) * 0.8,
      })),
    [],
  );
  const ripples = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        left: `${(6 + seeded(i + 7) * 88).toFixed(1)}%`,
        delay: `${(seeded(i + 200) * 3).toFixed(2)}s`,
      })),
    [],
  );

  return (
    <div
      className={cn('relative isolate overflow-hidden', className)}
      style={{ background: 'linear-gradient(to bottom, var(--fr-sky-top), var(--fr-sky-bottom) 70%)' }}
    >
      {/* Rain (sits behind the water so drops disappear into the surface) */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        {drops.map((d, i) => (
          <span
            key={i}
            className="fr-raindrop"
            style={{ left: d.left, '--delay': d.delay, '--dur': d.dur, '--fall': '460px', transform: `scaleY(${d.scale})` }}
          />
        ))}
      </div>

      {/* Water body: fixed height, lifted with transform so the animation never touches layout */}
      <div
        className="fr-water-level pointer-events-none absolute inset-x-0 bottom-0"
        style={{
          '--level': clamped,
          height: "340px",
          transform: `translateY(calc((1 - ${clamped}) * 130px))`,
          transition: 'transform 1600ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 1200 80" preserveAspectRatio="none" className="fr-wave-drift-b absolute left-0 -top-[34px] h-[80px] w-[200%] max-w-none" style={{ fill: 'var(--fr-water-1)' }}>
          <path d={WAVE_D} />
        </svg>
        <svg viewBox="0 0 1200 80" preserveAspectRatio="none" className="fr-wave-drift-a absolute left-0 -top-[26px] h-[80px] w-[200%] max-w-none" style={{ fill: 'var(--fr-water-2)' }}>
          <path d={WAVE_D} />
        </svg>
        <svg viewBox="0 0 1200 80" preserveAspectRatio="none" className="fr-wave-drift-c absolute left-0 -top-[14px] h-[80px] w-[200%] max-w-none" style={{ fill: 'var(--fr-water-3)' }}>
          <path d={WAVE_D} />
          <path d={WAVE_TOP} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="absolute inset-x-0 top-[40px] bottom-0" style={{ background: 'linear-gradient(to bottom, var(--fr-water-3), color-mix(in oklab, var(--fr-water-3) 55%, #02100f))' }} />

        {ripples.map((r, i) => (
          <span key={i} className="fr-ripple" style={{ left: r.left, top: '6px', '--delay': r.delay }} />
        ))}
      </div>

      {/* Depth markers floating on the surface (not inside the aria-hidden water layer) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 hidden sm:block"
        style={{
          height: "340px",
          transform: `translateY(calc((1 - ${clamped}) * 130px))`,
          transition: 'transform 1600ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {markers.map((m, i) => (
          <div key={m.depth} className="absolute" style={{ left: m.left, top: '-30px' }}>
            <div className="fr-drop-in" style={{ '--delay': `${900 + i * 220}ms` }}>
              <div className="fr-bob flex flex-col items-center gap-1" style={{ '--delay': `${i * 0.7}s` }}>
                <span
                  aria-hidden="true"
                  className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]"
                  dangerouslySetInnerHTML={{ __html: buildMarkerSvg({ depth: m.depth, size: m.size ?? 40 }) }}
                />
                <span className="rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                  {DEPTH_META[m.depth]?.label ?? m.depth}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className={cn('relative', innerClassName)}>{children}</div>
    </div>
  );
}
