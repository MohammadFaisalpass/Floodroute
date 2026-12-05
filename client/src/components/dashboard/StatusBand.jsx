import { Skeleton } from '@/components/ui/skeleton';
import { DEPTH_META, isLiveStatus } from '@/lib/depth.js';
import { buildMarkerSvg } from '@/lib/markerSvg.js';
import { SEV_STYLE } from '@/lib/severity.js';

const ORDER = [
  ['waist', 'red'],
  ['knee', 'orange'],
  ['ankle', 'yellow'],
  ['unknown', 'grey'],
];

const LIVE_TEXT = {
  realtime: 'Live updates on',
  polling: 'Refreshing every 60 s',
  connecting: 'Connecting to live updates…',
};

/** The water level of the map view at a glance: one stacked bar instead of a row of identical stat cards. */
export default function StatusBand({ reports, generatedAt, live, pending }) {
  if (pending) return <Skeleton className="h-36 w-full rounded-xl" />;

  const active = reports.filter((r) => isLiveStatus(r.status));
  const counts = ORDER.map(([depth]) => active.filter((r) => r.depth_category === depth).length);
  const total = active.length;
  const demo = active.filter((r) => r.is_demo).length;
  const summary = ORDER.map(([depth], i) => `${counts[i]} ${DEPTH_META[depth].label.toLowerCase()}`).join(', ');

  return (
    <section aria-labelledby="band-heading" className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="band-heading" className="text-2xl font-bold leading-tight">
            {total} active report{total === 1 ? '' : 's'} in this map view
          </h2>
          <p className="text-sm text-muted-foreground">
            {counts[0] > 0 ? `${counts[0]} reported waist deep.` : 'No waist-deep reports in view.'}{' '}
            {demo > 0 && `${demo} of these ${demo === 1 ? 'is a' : 'are'} DEMO ${demo === 1 ? 'report' : 'reports'}.`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          {live === 'realtime' && <span className="fr-live-dot" aria-hidden="true" />}
          <span>{LIVE_TEXT[live]}</span>
          {generatedAt && (
            <span>
              · updated <time dateTime={generatedAt}>{new Date(generatedAt).toLocaleTimeString()}</time>
            </span>
          )}
        </div>
      </div>

      <div role="img" aria-label={summary} className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-muted">
        {ORDER.map(([depth, sev], i) => (
          <div
            key={depth}
            className={`h-full transition-[width] duration-700 ${SEV_STYLE[sev].bar}`}
            style={{ width: total ? `${(counts[i] / total) * 100}%` : 0 }}
          />
        ))}
      </div>

      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        {ORDER.map(([depth], i) => (
          <li key={depth} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className="inline-flex"
              dangerouslySetInnerHTML={{ __html: buildMarkerSvg({ depth, size: 20 }) }}
            />
            <span className="font-bold tabular-nums">{counts[i]}</span>
            <span className="text-muted-foreground">{DEPTH_META[depth].label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
