import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

// Water level on the body (SVG y, ground is at 224). The scale is the one FloodRoute reports use:
// ankle, knee and waist deep, each with its severity colour, letter and name.
const LEVELS = [
  { key: 'ankle', name: 'Ankle', letter: 'A', y: 207, fill: 'fill-sev-yellow', text: 'Up to about 15 cm' },
  { key: 'knee', name: 'Knee', letter: 'K', y: 166, fill: 'fill-sev-orange', text: 'About 15–50 cm' },
  { key: 'waist', name: 'Waist', letter: 'W', y: 108, fill: 'fill-sev-red', text: 'About 50 cm or more' },
];
const WAVE = 'M0 0c20-8 40 8 60 0s40-8 60 0 40 8 60 0 40-8 60 0 40 8 60 0 40-8 60 0 40 8 60 0 40-8 60 0V200H0z';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A person standing in rising water, marked with FloodRoute's depth scale.
 *   level      'ankle' | 'knee' | 'waist' | null  (null = no extra emphasis, water at ankle)
 *   autoplay   water rises through the three levels on its own (paused with reduced motion)
 *   tone       'light' (on white/mist) or 'dark' (on navy)
 *   decorative hide from screen readers (use when the same information is shown as text next to it)
 */
export default function DepthGauge({ level = null, autoplay = false, tone = 'light', decorative = false, className }) {
  const [auto, setAuto] = useState('knee');

  useEffect(() => {
    if (!autoplay || prefersReducedMotion()) return undefined;
    const order = ['ankle', 'knee', 'waist'];
    let i = 0;
    setAuto(order[0]);
    const id = setInterval(() => {
      i = (i + 1) % order.length;
      setAuto(order[i]);
    }, 2600);
    return () => clearInterval(id);
  }, [autoplay]);

  const active = autoplay ? auto : level;
  const current = LEVELS.find((l) => l.key === active) ?? LEVELS[0];
  const body = tone === 'dark' ? 'fill-white/85' : 'fill-ink';
  const label = tone === 'dark' ? 'fill-white' : 'fill-ink';
  const faint = tone === 'dark' ? 'stroke-white/40' : 'stroke-ink/30';

  return (
    <svg
      viewBox="0 0 250 240"
      className={cn('w-full max-w-[16rem]', className)}
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': `Water depth gauge. Ankle deep is up to about 15 cm, knee deep about 15 to 50 cm, waist deep about 50 cm or more.${active ? ` ${current.name} deep is highlighted.` : ''}` })}
    >
      {/* person */}
      <g className={body}>
        <circle cx="70" cy="26" r="14" />
        <rect x="50" y="44" width="40" height="62" rx="14" />
        <rect x="36" y="48" width="10" height="54" rx="5" />
        <rect x="94" y="48" width="10" height="54" rx="5" />
        <rect x="52" y="104" width="16" height="118" rx="7" />
        <rect x="72" y="104" width="16" height="118" rx="7" />
      </g>

      {/* water: rises to the chosen level */}
      <g
        className="transition-transform duration-1000 ease-out motion-reduce:transition-none"
        style={{ transform: `translateY(${current.y}px)` }}
      >
        <g className="fill-primary/55">
          <g className="fr-wave-a">
            <path d={WAVE} />
          </g>
        </g>
        <g className="fill-primary/35">
          <g className="fr-wave-b" transform="translate(0 6)">
            <path d={WAVE} />
          </g>
        </g>
      </g>
      <line x1="10" y1="224" x2="125" y2="224" className={cn('stroke-2', faint)} />

      {/* scale */}
      {LEVELS.map((l) => {
        const on = l.key === current.key;
        return (
          <g key={l.key} opacity={on ? 1 : 0.8}>
            <line x1="108" y1={l.y} x2="150" y2={l.y} strokeDasharray="3 3" className={cn('stroke-[1.5]', faint)} />
            <circle cx="162" cy={l.y} r={on ? 11 : 9} className={cn(l.fill, 'transition-all duration-500')} />
            <text x="162" y={l.y + 4} textAnchor="middle" className="fill-white text-[11px] font-bold">
              {l.letter}
            </text>
            <text x="180" y={l.y + 5} className={cn(label, 'text-[13px]', on ? 'font-bold' : 'font-normal')}>
              {l.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
