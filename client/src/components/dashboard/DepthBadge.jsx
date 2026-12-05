import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { DEPTH_META, isLiveStatus } from '@/lib/depth.js';
import { buildMarkerSvg } from '@/lib/markerSvg.js';
import { SEV_STYLE, severityOf } from '@/lib/severity.js';

/** Depth as a badge: severity colour + the same shape and letter as the map marker + a text label. */
export default function DepthBadge({ report, className }) {
  const meta = DEPTH_META[report.depth_category] ?? DEPTH_META.unknown;
  const dim = !isLiveStatus(report.status);
  // buildMarkerSvg only interpolates constants and enum values, so the string is safe to inject.
  const glyph = buildMarkerSvg({ depth: report.depth_category, demo: report.is_demo, dim, size: 16 });

  return (
    <Badge
      variant="outline"
      className={cn('gap-1.5 border-transparent px-2 py-0.5 text-sm font-bold', SEV_STYLE[severityOf(report)].badge, className)}
    >
      <span aria-hidden="true" className="inline-flex" dangerouslySetInnerHTML={{ __html: glyph }} />
      {meta.label}
    </Badge>
  );
}
