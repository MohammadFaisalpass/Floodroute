import { useEffect, useRef } from 'react';
import { TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { describeArea } from '@/lib/areas.js';
import { formatAge, isLiveStatus } from '@/lib/depth.js';

const isDeep = (r) => r.depth_category === 'waist' && isLiveStatus(r.status);

/**
 * Toasts when a NEW waist-deep report arrives while the dashboard is open.
 * Only real reports observed in the last 10 minutes count, so panning the map or loading older
 * reports never fires an alert, and demo data never raises a false alarm.
 */
export function useNewDeepReportToasts(reports, ready) {
  const seen = useRef(null);
  useEffect(() => {
    if (!ready) return;
    const deep = reports.filter((r) => isDeep(r) && !r.is_demo);
    if (seen.current === null) {
      seen.current = new Set(deep.map((r) => r.id));
      return;
    }
    for (const r of deep) {
      if (seen.current.has(r.id)) continue;
      seen.current.add(r.id);
      if (Number(r.age_minutes) < 10) {
        toast.warning('New waist-deep report', { description: `${describeArea(r.latitude, r.longitude)}, unverified` });
      }
    }
  }, [reports, ready]);
}

/** The most serious reports in view, as buttons that jump to them on the map. */
export function AttentionCard({ reports, onShowOnMap }) {
  const items = reports
    .filter(isDeep)
    .sort((a, b) => Number(a.age_minutes) - Number(b.age_minutes))
    .slice(0, 5);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <TriangleAlert className="h-5 w-5 text-sev-red" aria-hidden="true" />
          Needs attention
        </CardTitle>
        <CardDescription>Newest waist-deep reports in this view.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm">
            No waist-deep reports in view. That does not mean the roads are safe: reports only appear when
            someone submits them.
          </p>
        ) : (
          <ul className="divide-y">
            {items.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onShowOnMap(r)}
                  className="w-full rounded-md px-1 py-2 text-left hover:bg-muted"
                >
                  <span className="block font-bold">
                    {describeArea(r.latitude, r.longitude)}
                    {r.is_demo && <span className="ml-2 text-sm font-bold text-caution">DEMO</span>}
                  </span>
                  <span className="block text-sm text-muted-foreground">Waist deep, {formatAge(r.age_minutes)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
