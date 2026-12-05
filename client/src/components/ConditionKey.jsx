const conditions = [
  {
    label: 'Reported passable',
    text: 'Someone reported the road is clear.',
    color: 'text-passable',
    icon: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  },
  {
    label: 'Reported: use caution',
    text: 'Someone reported standing water or damage.',
    color: 'text-caution',
    icon: <path d="M12 4l9 16H3L12 4zM12 10v4M12 17v.5" />,
  },
  {
    label: 'Reported flooded',
    text: 'Someone reported the road is flooded or blocked.',
    color: 'text-flooded',
    icon: <path d="M3 10c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0" />,
  },
];

/** Explains how reported conditions will be labelled. Each state uses a label, an icon and a colour. */
export default function ConditionKey() {
  return (
    <section aria-labelledby="condition-key-title" className="rounded-md border border-silt bg-card p-5">
      <h2 id="condition-key-title" className="text-lg font-bold">
        How reports will be labelled
      </h2>
      <ul className="mt-4 space-y-4">
        {conditions.map(({ label, text, color, icon }) => (
          <li key={label} className="flex gap-3">
            <svg
              className={`mt-0.5 h-6 w-6 shrink-0 ${color}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {icon}
            </svg>
            <div>
              <p className={`font-bold ${color}`}>{label}</p>
              <p className="text-ink/80">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
