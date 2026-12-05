import { Label } from '@/components/ui/label';
import { DEPTH_META, DEPTH_ORDER } from '../lib/depth.js';
import { buildMarkerSvg } from '../lib/markerSvg.js';

/** filters = { depths: string[], statusMode: 'active' | 'history', demo: 'include' | 'exclude' | 'only' } */
export default function MapFilters({ filters, onChange }) {
  function toggleDepth(depth) {
    const has = filters.depths.includes(depth);
    onChange({ ...filters, depths: has ? filters.depths.filter((d) => d !== depth) : [...filters.depths, depth] });
  }

  const selectClass = 'h-10 w-full rounded-lg border border-input bg-card px-3 text-foreground shadow-xs transition-shadow focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_30%,transparent)]';

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => e.preventDefault()} aria-label="Map filters">
      <fieldset>
        <legend className="mb-1.5 font-bold">Water depth</legend>
        <div className="flex flex-wrap gap-2">
          {DEPTH_ORDER.map((depth) => (
            <div
              key={depth}
              className={`relative flex items-center gap-2 rounded-full border px-3 py-1.5 transition-all duration-200 active:scale-[0.97] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-tide ${filters.depths.includes(depth) ? 'border-primary bg-primary/12 font-semibold text-foreground' : 'border-input bg-muted/50 text-muted-foreground hover:border-primary/40'}`}
            >
              <input
                id={`depth-${depth}`}
                type="checkbox"
                checked={filters.depths.includes(depth)}
                onChange={() => toggleDepth(depth)}
                className="h-4 w-4 accent-primary"
              />
              {/* The glyph sits beside the label, not inside it, so the label text stays exactly the depth name. */}
              <span aria-hidden="true" className="pointer-events-none inline-flex" dangerouslySetInnerHTML={{ __html: buildMarkerSvg({ depth, size: 18 }) }} />
              <label htmlFor={`depth-${depth}`} className="cursor-pointer after:absolute after:inset-0">
                {DEPTH_META[depth].label}
              </label>
            </div>
          ))}
        </div>
      </fieldset>

      <div>
        <Label htmlFor="status-filter" className="mb-1.5 font-bold">
          Show
        </Label>
        <select
          id="status-filter"
          value={filters.statusMode}
          onChange={(e) => onChange({ ...filters, statusMode: e.target.value })}
          className={selectClass}
        >
          <option value="active">Active reports only</option>
          <option value="history">Include expired and cleared (last 24 h)</option>
        </select>
      </div>

      <div>
        <Label htmlFor="demo-filter" className="mb-1.5 font-bold">
          Demo data
        </Label>
        <select
          id="demo-filter"
          value={filters.demo}
          onChange={(e) => onChange({ ...filters, demo: e.target.value })}
          className={selectClass}
        >
          <option value="include">Show demo reports</option>
          <option value="exclude">Hide demo reports</option>
          <option value="only">Only demo reports</option>
        </select>
      </div>
    </form>
  );
}
