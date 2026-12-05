import { cn } from '@/lib/utils';

/**
 * A single hand-drawn-feeling wave that draws itself left to right on mount.
 * The page-header divider and the empty-state accent both use it.
 */
export default function Waveline({ className, strokeWidth = 2 }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 480 14"
      preserveAspectRatio="none"
      className={cn('fr-waveline block h-3.5 w-full text-primary', className)}
    >
      <path
        pathLength="1"
        d="M0 8 C 20 1, 40 1, 60 8 S 100 15, 120 8 S 160 1, 180 8 S 220 15, 240 8 S 280 1, 300 8 S 340 15, 360 8 S 400 1, 420 8 S 460 15, 480 8"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
