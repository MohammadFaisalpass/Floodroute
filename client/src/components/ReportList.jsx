import { reportLabel } from '../lib/depth.js';

/** Text alternative to the map: every report in view as a list of buttons. */
export default function ReportList({ reports, selectedId, onSelect }) {
  return (
    <details className="rounded-xl border bg-card p-4 shadow-sm">
      <summary className="cursor-pointer font-bold">List of reports in this view ({reports.length})</summary>
      {reports.length === 0 ? (
        <p className="mt-3 text-sm">No reports to list.</p>
      ) : (
        <ul className="mt-3 divide-y divide-silt">
          {reports.map((r, i) => (
            <li key={r.id} className="fr-stagger-item" style={{ '--i': Math.min(i, 14) }}>
              <button
                type="button"
                onClick={() => onSelect(r.id)}
                aria-current={r.id === selectedId ? 'true' : undefined}
                className="w-full rounded-md px-2 py-2 text-left hover:bg-muted aria-[current=true]:bg-accent aria-[current=true]:font-bold"
              >
                {reportLabel(r)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
