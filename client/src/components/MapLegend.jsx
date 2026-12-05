import { buildMarkerSvg } from '../lib/markerSvg.js';
import { DEPTH_META, DEPTH_ORDER } from '../lib/depth.js';

function Glyph({ svg }) {
  // svg is built from constants only (see markerSvg.js), never from user data.
  return <span className="inline-flex shrink-0" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Explains every marker. Each entry has a shape, a letter and a text label, so colour is never the only cue. */
export default function MapLegend() {
  return (
    <section aria-labelledby="legend-heading" className="rounded-lg border border-border bg-card p-4">
      <h2 id="legend-heading" className="mb-3 text-lg font-bold">
        Map legend
      </h2>

      <ul className="space-y-2">
        {DEPTH_ORDER.map((depth) => (
          <li key={depth} className="flex items-center gap-3">
            <Glyph svg={buildMarkerSvg({ depth, size: 30 })} />
            <span>
              <span className="font-bold">{DEPTH_META[depth].label}</span>
              <span className="block text-sm text-muted-foreground">
                {DEPTH_META[depth].shape} marker with “{DEPTH_META[depth].short}”: {DEPTH_META[depth].hint}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <h3 className="mb-2 mt-4 font-bold">Marker styles</h3>
      <ul className="space-y-2 text-sm">
        <li className="flex items-center gap-3">
          <Glyph svg={buildMarkerSvg({ depth: 'knee', demo: true, size: 30 })} />
          <span>
            <span className="font-bold">Dashed outline, lighter fill: DEMO data.</span> Example reports, not real
            observations.
          </span>
        </li>
        <li className="flex items-center gap-3">
          <Glyph svg={buildMarkerSvg({ depth: 'knee', dim: true, size: 30 })} />
          <span>
            <span className="font-bold">Faded marker:</span> expired or cleared report, shown only as recent history.
          </span>
        </li>
        <li className="flex items-center gap-3">
          <Glyph svg={buildMarkerSvg({ depth: 'knee', selected: true, size: 30 })} />
          <span>
            <span className="font-bold">Blue ring:</span> the report you are viewing.
          </span>
        </li>
      </ul>

      <p className="mt-4 text-sm text-muted-foreground">
        Reports are community observations. They are not verified and may be wrong or out of date.
      </p>
    </section>
  );
}
